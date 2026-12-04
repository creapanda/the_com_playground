import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

const moderationTransitions = {
  HIDE: { from: ["PENDING"], to: "HIDDEN_TEMP" },
  RESTORE: { from: ["HIDDEN_TEMP"], to: "PENDING" },
  RESOLVE: { from: ["PENDING", "HIDDEN_TEMP"], to: "RESOLVED" },
  REJECT: { from: ["PENDING", "HIDDEN_TEMP"], to: "REJECTED" },
} as const;

type ModerationAction = keyof typeof moderationTransitions;
type ReportAction = ModerationAction | "REPORTER_RESPONSE" | "AUTHOR_RESPONSE";
type ReportStatus = "PENDING" | "HIDDEN_TEMP" | "RESOLVED" | "REJECTED";

type CopyrightReportActionInput = {
  actorId: string;
  reportId: string;
  action: ReportAction;
  note: string;
};

// Supply actorId from the authenticated server session.
export async function recordCopyrightReportAction(
  pool: Pool,
  { actorId, reportId, action, note }: CopyrightReportActionInput,
) {
  const message = note.trim();
  if (!message) {
    throw new Error("A reason or response is required.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");

    const { rows: [actor] } = await client.query<{ id: string; role: "MEMBER" | "ADMIN" }>(
      `SELECT id, role FROM users
       WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL
       FOR SHARE`,
      [actorId],
    );
    if (!actor) {
      throw new Error("An active account is required.");
    }

    // Serialize decisions across all reports for the same post.
    const { rows: [post] } = await client.query<{ id: string; user_id: string }>(
      `SELECT p.id, p.user_id
       FROM posts p JOIN copyright_reports r ON r.target_post_id = p.id
       WHERE r.id = $1
       FOR UPDATE OF p`,
      [reportId],
    );
    if (!post) {
      throw new Error("Copyright report not found.");
    }

    const { rows: [report] } = await client.query<{
      reporter_id: string;
      status: ReportStatus;
    }>(
      `SELECT reporter_id, status FROM copyright_reports
       WHERE id = $1 AND target_post_id = $2
       FOR UPDATE`,
      [reportId, post.id],
    );
    if (!report) {
      throw new Error("Copyright report not found.");
    }
    if (report.status === "RESOLVED" || report.status === "REJECTED") {
      throw new Error("The copyright report is closed.");
    }

    let status: ReportStatus = report.status;
    if (action === "REPORTER_RESPONSE" || action === "AUTHOR_RESPONSE") {
      const participantId = action === "REPORTER_RESPONSE" ? report.reporter_id : post.user_id;
      if (actor.id !== participantId) {
        throw new Error("Only the relevant participant can submit this response.");
      }
    } else {
      if (actor.role !== "ADMIN") {
        throw new Error("Only a site administrator can moderate copyright reports.");
      }

      const transition = moderationTransitions[action];
      if (!transition || !(transition.from as readonly ReportStatus[]).includes(report.status)) {
        throw new Error("This action is unavailable for the current report status.");
      }

      status = transition.to;
    }

    await client.query(
      "UPDATE copyright_reports SET status = $1, updated_at = now() WHERE id = $2",
      [status, reportId],
    );
    if (status !== report.status) {
      await client.query(
        `UPDATE posts p
         SET hidden_at = CASE WHEN EXISTS (
           SELECT 1 FROM copyright_reports r
           WHERE r.target_post_id = p.id AND r.status IN ('HIDDEN_TEMP', 'RESOLVED')
         ) THEN coalesce(p.hidden_at, now()) END
         WHERE p.id = $1`,
        [post.id],
      );
    }
    await client.query(
      `INSERT INTO copyright_report_actions (id, report_id, actor_id, action, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [randomUUID(), reportId, actorId, action, message],
    );

    await client.query("COMMIT");
    return status;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
