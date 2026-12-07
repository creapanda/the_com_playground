import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Pool } from "pg";
import type { Contract } from "../prisma/schema.d.ts";
import contractJson from "../prisma/schema.json" with { type: "json" };
import { recordCopyrightReportAction } from "../src/modules/posts/copyright-moderation.ts";

let pool: Pool;

type PgError = Error & { code?: string; constraint?: string };

async function assertPgError(
  promise: Promise<unknown>,
  expectedCode: string,
  expectedConstraint?: string,
) {
  await assert.rejects(promise, (err: PgError) => {
    assert.equal(err.code, expectedCode, `Expected PG error code ${expectedCode}, got ${err.code}: ${err.message}`);
    if (expectedConstraint) {
      assert.equal(
        err.constraint,
        expectedConstraint,
        `Expected constraint ${expectedConstraint}, got ${err.constraint}`,
      );
    }
    return true;
  });
}

async function createUser(
  role: "MEMBER" | "ADMIN" = "MEMBER",
  status: "ACTIVE" | "SUSPENDED" | "BANNED" = "ACTIVE",
) {
  const id = randomUUID();
  const email = `test-${id}@example.com`;
  await pool.query(
    `INSERT INTO users (id, email, password_hash, role, status, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [id, email, "hashed-password", role, status],
  );
  return id;
}

async function createProfile(userId: string, displayName = "Test Artist") {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO profiles (id, user_id, display_name, updated_at)
     VALUES ($1, $2, $3, now())`,
    [id, userId, displayName],
  );
  return id;
}

async function createPost(userId: string, communityId: string | null = null) {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO posts (id, user_id, community_id, content, copyright_agreed, updated_at)
     VALUES ($1, $2, $3, $4, true, now())`,
    [id, userId, communityId, "Test post content"],
  );
  return id;
}

/**
 * Clean up all test tables in reverse dependency order.
 * Safe because the test suite targets an isolated/local dev DB.
 */
async function cleanDatabase(userIds: string[], styleIds: number[] = []) {
  if (userIds.length > 0) {
    await pool.query(`DELETE FROM copyright_report_actions WHERE actor_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(
      `DELETE FROM copyright_report_actions
       WHERE report_id IN (SELECT id FROM copyright_reports WHERE reporter_id = ANY($1::uuid[]))`,
      [userIds],
    );
    await pool.query(`DELETE FROM copyright_reports WHERE reporter_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(
      `DELETE FROM copyright_reports
       WHERE target_post_id IN (SELECT id FROM posts WHERE user_id = ANY($1::uuid[]))`,
      [userIds],
    );
    await pool.query(
      `DELETE FROM messages
       WHERE sender_id = ANY($1::uuid[])
          OR conversation_id IN (
            SELECT id FROM conversations WHERE user1_id = ANY($1::uuid[]) OR user2_id = ANY($1::uuid[])
          )`,
      [userIds],
    );
    await pool.query(
      `DELETE FROM conversations WHERE user1_id = ANY($1::uuid[]) OR user2_id = ANY($1::uuid[])`,
      [userIds],
    );
    await pool.query(
      `DELETE FROM commission_requests WHERE client_id = ANY($1::uuid[]) OR artist_id = ANY($1::uuid[])`,
      [userIds],
    );
    await pool.query(`DELETE FROM likes WHERE user_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(`DELETE FROM comments WHERE user_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(`DELETE FROM posts WHERE user_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(`DELETE FROM community_members WHERE user_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(`DELETE FROM communities WHERE creator_id = ANY($1::uuid[])`, [userIds]);
    await pool.query(
      `DELETE FROM friendships WHERE requester_id = ANY($1::uuid[]) OR addressee_id = ANY($1::uuid[])`,
      [userIds],
    );
    await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [userIds]);
  }
  if (styleIds.length > 0) {
    await pool.query(`DELETE FROM art_styles WHERE id = ANY($1::int[])`, [styleIds]);
  }
}

describe("Database Schema, Relationships & Triggers", () => {
  before(() => {
    assert.ok(process.env.DATABASE_URL, "DATABASE_URL must be configured in .env");
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });

  after(async () => {
    await pool.end();
  });

  describe("Group 1: Users, Profiles & ArtStyles", () => {
    it("enforces 1-1 User->Profile, M-N Profile<->ArtStyle, and cascades on User/ArtStyle delete", async () => {
      const userId = await createUser();
      const styleIds: number[] = [];

      try {
        const profileId = await createProfile(userId, "Artist One");

        // Duplicate profile for same user must fail
        await assertPgError(createProfile(userId, "Duplicate Profile"), "23505");

        const styleName = `Anime-${randomUUID()}`;
        const { rows: [style] } = await pool.query<{ id: number }>(
          `INSERT INTO art_styles (name) VALUES ($1) RETURNING id`,
          [styleName],
        );
        styleIds.push(style.id);

        // Duplicate style name must fail
        await assertPgError(
          pool.query(`INSERT INTO art_styles (name) VALUES ($1)`, [styleName]),
          "23505",
        );

        await pool.query(
          `INSERT INTO artist_styles (profile_id, style_id) VALUES ($1, $2)`,
          [profileId, style.id],
        );

        // Duplicate artist_style link must fail
        await assertPgError(
          pool.query(`INSERT INTO artist_styles (profile_id, style_id) VALUES ($1, $2)`, [profileId, style.id]),
          "23505",
        );

        // Deleting User cascades to Profile and ArtistStyle
        await pool.query(`DELETE FROM users WHERE id = $1`, [userId]);

        const profilesRes = await pool.query(`SELECT id FROM profiles WHERE id = $1`, [profileId]);
        assert.equal(profilesRes.rowCount, 0);

        const artistStylesRes = await pool.query(`SELECT * FROM artist_styles WHERE profile_id = $1`, [profileId]);
        assert.equal(artistStylesRes.rowCount, 0);
      } finally {
        await cleanDatabase([userId], styleIds);
      }
    });
  });

  describe("Group 2: Commission Services & Requests", () => {
    it("enforces composite service->profile->artist integrity and handles service deletion", async () => {
      const clientId = await createUser();
      const artistId = await createUser();
      const otherArtistId = await createUser();

      try {
        const artistProfileId = await createProfile(artistId, "Main Artist");
        const otherProfileId = await createProfile(otherArtistId, "Other Artist");

        const serviceId = randomUUID();
        await pool.query(
          `INSERT INTO commission_services (id, profile_id, title, base_price, estimated_days, updated_at)
           VALUES ($1, $2, 'Full Body', 50.00, 7, now())`,
          [serviceId, artistProfileId],
        );

        // 1. Reject partial service reference (service_id without service_profile_id)
        await assertPgError(
          pool.query(
            `INSERT INTO commission_requests (id, client_id, artist_id, service_id, service_profile_id, description, updated_at)
             VALUES ($1, $2, $3, $4, NULL, 'Partial ref', now())`,
            [randomUUID(), clientId, artistId, serviceId],
          ),
          "23514",
          "commission_requests_complete_service_reference_bf9aa222",
        );

        // 2. Reject mismatched artist_id vs service_profile_id
        await assertPgError(
          pool.query(
            `INSERT INTO commission_requests (id, client_id, artist_id, service_id, service_profile_id, description, updated_at)
             VALUES ($1, $2, $3, $4, $5, 'Wrong artist', now())`,
            [randomUUID(), clientId, otherArtistId, serviceId, artistProfileId],
          ),
          "23503",
          "commission_requests_service_profile_id_artist_id_fkey",
        );

        // 3. Reject service belonging to another artist's profile
        const otherServiceId = randomUUID();
        await pool.query(
          `INSERT INTO commission_services (id, profile_id, title, base_price, estimated_days, updated_at)
           VALUES ($1, $2, 'Other Service', 30.00, 3, now())`,
          [otherServiceId, otherProfileId],
        );

        await assertPgError(
          pool.query(
            `INSERT INTO commission_requests (id, client_id, artist_id, service_id, service_profile_id, description, updated_at)
             VALUES ($1, $2, $3, $4, $5, 'Cross-artist service', now())`,
            [randomUUID(), clientId, artistId, otherServiceId, artistProfileId],
          ),
          "23503",
          "commission_requests_service_id_service_profile_id_fkey",
        );

        // 4. Valid CommissionRequest succeeds
        const requestId = randomUUID();
        await pool.query(
          `INSERT INTO commission_requests (id, client_id, artist_id, service_id, service_profile_id, description, budget, updated_at)
           VALUES ($1, $2, $3, $4, $5, 'Valid request', 60.00, now())`,
          [requestId, clientId, artistId, serviceId, artistProfileId],
        );

        // 5. Deleting User with active CommissionRequest is restricted (PG 23001)
        await assertPgError(
          pool.query(`DELETE FROM users WHERE id = $1`, [clientId]),
          "23001",
        );
        await assertPgError(
          pool.query(`DELETE FROM users WHERE id = $1`, [artistId]),
          "23001",
        );

        // 6. Deleting CommissionService sets both service_id and service_profile_id to NULL
        await pool.query(`DELETE FROM commission_services WHERE id = $1`, [serviceId]);
        const { rows: [reqAfter] } = await pool.query<{
          service_id: string | null;
          service_profile_id: string | null;
        }>(`SELECT service_id, service_profile_id FROM commission_requests WHERE id = $1`, [requestId]);
        assert.equal(reqAfter.service_id, null);
        assert.equal(reqAfter.service_profile_id, null);
      } finally {
        await cleanDatabase([clientId, artistId, otherArtistId]);
      }
    });
  });

  describe("Group 3: Posts, Comments, Likes, Friendships & Communities", () => {
    it("enforces friendships uniqueness/distinctness, community restrict/setNull, and comment/like cascades", async () => {
      const u1 = await createUser();
      const u2 = await createUser();

      try {
        // Friendship: self-friend rejected
        await assertPgError(
          pool.query(
            `INSERT INTO friendships (id, requester_id, addressee_id, updated_at) VALUES ($1, $2, $2, now())`,
            [randomUUID(), u1],
          ),
          "23514",
          "friendships_distinct_users_9c98cb4f",
        );

        // Friendship: u1 -> u2 succeeds, reverse u2 -> u1 rejected
        await pool.query(
          `INSERT INTO friendships (id, requester_id, addressee_id, updated_at) VALUES ($1, $2, $3, now())`,
          [randomUUID(), u1, u2],
        );
        await assertPgError(
          pool.query(
            `INSERT INTO friendships (id, requester_id, addressee_id, updated_at) VALUES ($1, $2, $3, now())`,
            [randomUUID(), u2, u1],
          ),
          "23505",
          "friendships_unordered_pair_e5a62693",
        );

        // Community & Post
        const communityId = randomUUID();
        const communityName = `ArtGroup-${randomUUID()}`;
        await pool.query(
          `INSERT INTO communities (id, creator_id, name, updated_at) VALUES ($1, $2, $3, now())`,
          [communityId, u1, communityName],
        );

        // Creator cannot be deleted while owning community (ON DELETE RESTRICT -> PG 23001)
        await assertPgError(
          pool.query(`DELETE FROM users WHERE id = $1`, [u1]),
          "23001",
        );

        // CommunityMember unique composite PK
        await pool.query(
          `INSERT INTO community_members (community_id, user_id, role) VALUES ($1, $2, 'ADMIN')`,
          [communityId, u1],
        );
        await assertPgError(
          pool.query(
            `INSERT INTO community_members (community_id, user_id) VALUES ($1, $2)`,
            [communityId, u1],
          ),
          "23505",
        );

        const postId = await createPost(u2, communityId);

        // Like unique composite PK
        await pool.query(`INSERT INTO likes (user_id, post_id) VALUES ($1, $2)`, [u1, postId]);
        await assertPgError(
          pool.query(`INSERT INTO likes (user_id, post_id) VALUES ($1, $2)`, [u1, postId]),
          "23505",
        );

        // Nested comments cascade on parent delete
        const parentCommentId = randomUUID();
        const childCommentId = randomUUID();
        await pool.query(
          `INSERT INTO comments (id, post_id, user_id, content, updated_at) VALUES ($1, $2, $3, 'Parent', now())`,
          [parentCommentId, postId, u1],
        );
        await pool.query(
          `INSERT INTO comments (id, post_id, user_id, parent_id, content, updated_at) VALUES ($1, $2, $3, $4, 'Reply', now())`,
          [childCommentId, postId, u2, parentCommentId],
        );
        await pool.query(`DELETE FROM comments WHERE id = $1`, [parentCommentId]);
        const childRes = await pool.query(`SELECT id FROM comments WHERE id = $1`, [childCommentId]);
        assert.equal(childRes.rowCount, 0);

        // Deleting community sets posts.community_id = NULL and cascades community_members
        await pool.query(`DELETE FROM communities WHERE id = $1`, [communityId]);
        const { rows: [postAfter] } = await pool.query<{ community_id: string | null }>(
          `SELECT community_id FROM posts WHERE id = $1`,
          [postId],
        );
        assert.equal(postAfter.community_id, null);

        const memberRes = await pool.query(
          `SELECT * FROM community_members WHERE community_id = $1`,
          [communityId],
        );
        assert.equal(memberRes.rowCount, 0);
      } finally {
        await cleanDatabase([u1, u2]);
      }
    });
  });

  describe("Group 4: Conversations & Messages Participant Guards", () => {
    it("enforces distinct users, unordered pair uniqueness, commission participant sync, and sender guard trigger", async () => {
      const client = await createUser();
      const artist = await createUser();
      const outsider = await createUser();

      try {
        // 1. Self-conversation rejected
        await assertPgError(
          pool.query(
            `INSERT INTO conversations (id, user1_id, user2_id) VALUES ($1, $2, $2)`,
            [randomUUID(), client],
          ),
          "23514",
          "conversations_distinct_users_dafa70ea",
        );

        // 2. Direct conversation (request_id IS NULL) + reverse duplicate rejected
        const directConvId = randomUUID();
        await pool.query(
          `INSERT INTO conversations (id, user1_id, user2_id) VALUES ($1, $2, $3)`,
          [directConvId, client, artist],
        );
        await assertPgError(
          pool.query(
            `INSERT INTO conversations (id, user1_id, user2_id) VALUES ($1, $2, $3)`,
            [randomUUID(), artist, client],
          ),
          "23505",
          "conversations_direct_pair_7ba55586",
        );

        // 3. Commission request + commission conversation
        const req1 = randomUUID();
        const req2 = randomUUID();
        await pool.query(
          `INSERT INTO commission_requests (id, client_id, artist_id, description, updated_at)
           VALUES ($1, $2, $3, 'Req 1', now()), ($4, $2, $3, 'Req 2', now())`,
          [req1, client, artist, req2],
        );

        // Non-matching participant (outsider) rejected by conversations_commission_participants
        await assertPgError(
          pool.query(
            `INSERT INTO conversations (id, user1_id, user2_id, request_id)
             VALUES ($1, $2, $3, $4)`,
            [randomUUID(), client, outsider, req1],
          ),
          "23514",
          "conversations_commission_participants_622fb796",
        );

        // Valid commission conversation (reversed user order artist, client) succeeds and auto-fills request_*_id
        const commConv1 = randomUUID();
        await pool.query(
          `INSERT INTO conversations (id, user1_id, user2_id, request_id)
           VALUES ($1, $2, $3, $4)`,
          [commConv1, artist, client, req1],
        );
        const { rows: [filled] } = await pool.query<{
          request_client_id: string;
          request_artist_id: string;
        }>(`SELECT request_client_id, request_artist_id FROM conversations WHERE id = $1`, [commConv1]);
        assert.equal(filled.request_client_id, client);
        assert.equal(filled.request_artist_id, artist);

        // Duplicate commission conversation for same request_id (even in reversed order) rejected
        await assertPgError(
          pool.query(
            `INSERT INTO conversations (id, user1_id, user2_id, request_id)
             VALUES ($1, $2, $3, $4)`,
            [randomUUID(), client, artist, req1],
          ),
          "23505",
          "conversations_commission_pair_23b0b380",
        );

        // Second commission conversation for different request_id between same users is allowed
        await pool.query(
          `INSERT INTO conversations (id, user1_id, user2_id, request_id)
           VALUES ($1, $2, $3, $4)`,
          [randomUUID(), client, artist, req2],
        );

        // 4. Updating conversation participants to a different pair is blocked by trigger
        await assertPgError(
          pool.query(
            `UPDATE conversations SET user2_id = $1 WHERE id = $2`,
            [outsider, directConvId],
          ),
          "23514",
          "conversations_fixed_participants",
        );

        // 5. Message sender guard: participant succeeds, outsider rejected on INSERT and UPDATE
        const msgId = randomUUID();
        await pool.query(
          `INSERT INTO messages (id, conversation_id, sender_id, content)
           VALUES ($1, $2, $3, 'Hello!')`,
          [msgId, directConvId, client],
        );

        await assertPgError(
          pool.query(
            `INSERT INTO messages (id, conversation_id, sender_id, content)
             VALUES ($1, $2, $3, 'Intruder!')`,
            [randomUUID(), directConvId, outsider],
          ),
          "23514",
          "messages_sender_in_conversation",
        );

        await assertPgError(
          pool.query(
            `UPDATE messages SET sender_id = $1 WHERE id = $2`,
            [outsider, msgId],
          ),
          "23514",
          "messages_sender_in_conversation",
        );
      } finally {
        await cleanDatabase([client, artist, outsider]);
      }
    });
  });

  describe("Group 4b: Copyright Reports & recordCopyrightReportAction", () => {
    it("enforces moderation state machine, permissions, hidden_at across multiple reports, and RESTRICT deletes", async () => {
      const author = await createUser("MEMBER");
      const reporter1 = await createUser("MEMBER");
      const reporter2 = await createUser("MEMBER");
      const admin = await createUser("ADMIN");

      try {
        const postId = await createPost(author);
        const report1 = randomUUID();
        const report2 = randomUUID();

        await pool.query(
          `INSERT INTO copyright_reports (id, reporter_id, target_post_id, reason, updated_at)
           VALUES ($1, $2, $4, 'Copied artwork', now()), ($3, $5, $4, 'Also copied', now())`,
          [report1, reporter1, report2, postId, reporter2],
        );

        // Non-admin cannot HIDE
        await assert.rejects(
          recordCopyrightReportAction(pool, {
            actorId: reporter1,
            reportId: report1,
            action: "HIDE",
            note: "Trying to hide",
          }),
          /Only a site administrator/,
        );

        // Reporter2 cannot submit REPORTER_RESPONSE on report1
        await assert.rejects(
          recordCopyrightReportAction(pool, {
            actorId: reporter2,
            reportId: report1,
            action: "REPORTER_RESPONSE",
            note: "Wrong reporter",
          }),
          /Only the relevant participant/,
        );

        // Reporter1 and Author can respond
        await recordCopyrightReportAction(pool, {
          actorId: reporter1,
          reportId: report1,
          action: "REPORTER_RESPONSE",
          note: "Here is proof",
        });
        await recordCopyrightReportAction(pool, {
          actorId: author,
          reportId: report1,
          action: "AUTHOR_RESPONSE",
          note: "Here is my WIP",
        });

        // Admin hides report1 -> post.hidden_at becomes non-null
        const status1 = await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId: report1,
          action: "HIDE",
          note: "Temporarily hiding",
        });
        assert.equal(status1, "HIDDEN_TEMP");

        const { rows: [postHidden] } = await pool.query<{ hidden_at: Date | null }>(
          `SELECT hidden_at FROM posts WHERE id = $1`,
          [postId],
        );
        assert.ok(postHidden.hidden_at !== null, "Post should be hidden after HIDE");

        // Admin hides and resolves report2 -> post stays hidden
        await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId: report2,
          action: "HIDE",
          note: "Hide report 2",
        });
        await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId: report2,
          action: "RESOLVE",
          note: "Confirmed infringement",
        });

        // Admin restores report1 -> post MUST REMAIN hidden because report2 is RESOLVED
        const status1AfterRestore = await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId: report1,
          action: "RESTORE",
          note: "Restore report 1",
        });
        assert.equal(status1AfterRestore, "PENDING");

        const { rows: [postStillHidden] } = await pool.query<{ hidden_at: Date | null }>(
          `SELECT hidden_at FROM posts WHERE id = $1`,
          [postId],
        );
        assert.ok(postStillHidden.hidden_at !== null, "Post must stay hidden while report2 is RESOLVED");

        // Closed report2 rejects further actions
        await assert.rejects(
          recordCopyrightReportAction(pool, {
            actorId: admin,
            reportId: report2,
            action: "REJECT",
            note: "Cannot reopen",
          }),
          /closed/,
        );

        // RESTRICT prevents deleting reported post or report with actions (PG 23001)
        await assertPgError(pool.query(`DELETE FROM posts WHERE id = $1`, [postId]), "23001");
        await assertPgError(pool.query(`DELETE FROM copyright_reports WHERE id = $1`, [report1]), "23001");
      } finally {
        await cleanDatabase([author, reporter1, reporter2, admin]);
      }
    });

    it("clears posts.hidden_at when the sole HIDDEN_TEMP report is RESTORED or REJECTED", async () => {
      const author = await createUser("MEMBER");
      const reporter = await createUser("MEMBER");
      const admin = await createUser("ADMIN");

      try {
        const postId = await createPost(author);
        const reportId = randomUUID();
        await pool.query(
          `INSERT INTO copyright_reports (id, reporter_id, target_post_id, reason, updated_at)
           VALUES ($1, $2, $3, 'Single report', now())`,
          [reportId, reporter, postId],
        );

        await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId,
          action: "HIDE",
          note: "Hide",
        });

        await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId,
          action: "RESTORE",
          note: "Restore",
        });

        const { rows: [postRestored] } = await pool.query<{ hidden_at: Date | null }>(
          `SELECT hidden_at FROM posts WHERE id = $1`,
          [postId],
        );
        assert.equal(postRestored.hidden_at, null, "Post hidden_at should be cleared when no active hide/resolve remains");
      } finally {
        await cleanDatabase([author, reporter, admin]);
      }
    });

    it("serializes concurrent recordCopyrightReportAction calls on the same post without losing hidden_at state", async () => {
      const author = await createUser("MEMBER");
      const reporter1 = await createUser("MEMBER");
      const reporter2 = await createUser("MEMBER");
      const admin = await createUser("ADMIN");

      try {
        const postId = await createPost(author);
        const r1 = randomUUID();
        const r2 = randomUUID();
        await pool.query(
          `INSERT INTO copyright_reports (id, reporter_id, target_post_id, reason, updated_at)
           VALUES ($1, $2, $4, 'Concurrent 1', now()), ($3, $5, $4, 'Concurrent 2', now())`,
          [r1, reporter1, r2, postId, reporter2],
        );

        // Run HIDE on r1 and RESOLVE on r2 concurrently
        const [s1, s2] = await Promise.all([
          recordCopyrightReportAction(pool, {
            actorId: admin,
            reportId: r1,
            action: "HIDE",
            note: "Concurrent hide",
          }),
          recordCopyrightReportAction(pool, {
            actorId: admin,
            reportId: r2,
            action: "RESOLVE",
            note: "Concurrent resolve",
          }),
        ]);
        assert.equal(s1, "HIDDEN_TEMP");
        assert.equal(s2, "RESOLVED");

        // Now RESTORE r1 while r2 is RESOLVED -> hidden_at must remain non-null
        await recordCopyrightReportAction(pool, {
          actorId: admin,
          reportId: r1,
          action: "RESTORE",
          note: "Restore r1",
        });

        const { rows: [postRow] } = await pool.query<{ hidden_at: Date | null }>(
          `SELECT hidden_at FROM posts WHERE id = $1`,
          [postId],
        );
        assert.ok(postRow.hidden_at !== null);
      } finally {
        await cleanDatabase([author, reporter1, reporter2, admin]);
      }
    });
  });

  describe("Group 5: Edge Cases (Cascades, Trigger Updates & Delete Interactions)", () => {
    it("handles Conversation.request_id UPDATEs, CommissionRequest delete vs direct thread, and Post cascades", async () => {
      const client = await createUser();
      const artist = await createUser();
      const other = await createUser();

      try {
        const artistProfile = await createProfile(artist, "Edge Artist");
        const serviceId = randomUUID();
        await pool.query(
          `INSERT INTO commission_services (id, profile_id, title, base_price, estimated_days, updated_at)
           VALUES ($1, $2, 'Bust', 25.00, 3, now())`,
          [serviceId, artistProfile],
        );

        const req1 = randomUUID();
        const req2 = randomUUID();
        const otherReq = randomUUID();
        await pool.query(
          `INSERT INTO commission_requests (id, client_id, artist_id, service_id, service_profile_id, description, updated_at)
           VALUES
             ($1, $2, $3, $4, $5, 'Req 1', now()),
             ($6, $2, $3, NULL, NULL, 'Req 2', now()),
             ($7, $2, $8, NULL, NULL, 'Other Req', now())`,
          [req1, client, artist, serviceId, artistProfile, req2, otherReq, other],
        );

        // Deleting Profile while CommissionRequest references service_profile_id is blocked (NoAction FK)
        await assertPgError(
          pool.query(`DELETE FROM profiles WHERE id = $1`, [artistProfile]),
          "23503",
        );

        // Conversation linked to req1, then updated to req2 -> trigger re-syncs request_*_id
        const commConv = randomUUID();
        await pool.query(
          `INSERT INTO conversations (id, user1_id, user2_id, request_id) VALUES ($1, $2, $3, $4)`,
          [commConv, client, artist, req1],
        );

        // Updating request_id to a request involving a different user pair is rejected
        await assertPgError(
          pool.query(`UPDATE conversations SET request_id = $1 WHERE id = $2`, [otherReq, commConv]),
          "23514",
          "conversations_commission_participants_622fb796",
        );

        // Updating request_id to req2 (same pair) succeeds
        await pool.query(`UPDATE conversations SET request_id = $1 WHERE id = $2`, [req2, commConv]);

        // If no direct conversation exists, deleting req2 sets conversations.request_id = NULL
        await pool.query(`DELETE FROM commission_requests WHERE id = $1`, [req2]);
        const { rows: [convAfter] } = await pool.query<{
          request_id: string | null;
          request_client_id: string | null;
          request_artist_id: string | null;
        }>(
          `SELECT request_id, request_client_id, request_artist_id FROM conversations WHERE id = $1`,
          [commConv],
        );
        assert.equal(convAfter.request_id, null);
        assert.equal(convAfter.request_client_id, null);
        assert.equal(convAfter.request_artist_id, null);

        // Now commConv IS the direct conversation (request_id IS NULL).
        // Create another commission conversation for req1; deleting req1 now collides with conversations_direct_pair
        await pool.query(
          `INSERT INTO conversations (id, user1_id, user2_id, request_id) VALUES ($1, $2, $3, $4)`,
          [randomUUID(), client, artist, req1],
        );
        await assertPgError(
          pool.query(`DELETE FROM commission_requests WHERE id = $1`, [req1]),
          "23505",
          "conversations_direct_pair_7ba55586",
        );

        // Clean Post delete cascades to comments & likes
        const postId = await createPost(client);
        await pool.query(
          `INSERT INTO comments (id, post_id, user_id, content, updated_at) VALUES ($1, $2, $3, 'Hi', now())`,
          [randomUUID(), postId, artist],
        );
        await pool.query(`INSERT INTO likes (user_id, post_id) VALUES ($1, $2)`, [artist, postId]);
        await pool.query(`DELETE FROM posts WHERE id = $1`, [postId]);

        const cCount = await pool.query(`SELECT count(*)::int AS c FROM comments WHERE post_id = $1`, [postId]);
        const lCount = await pool.query(`SELECT count(*)::int AS c FROM likes WHERE post_id = $1`, [postId]);
        assert.equal(cCount.rows[0].c, 0);
        assert.equal(lCount.rows[0].c, 0);
      } finally {
        await cleanDatabase([client, artist, other]);
      }
    });
  });

  describe("Group 6: Prisma 8 ORM (@prisma/orm-postgres)", () => {
    it("auto-populates @onCreate(uuid/now), @onUpdate(now), NumericString, Jsonb, and relation includes", async () => {
      const db = postgres({
        contract: contractFromJson<Contract>(contractJson),
        url: process.env.DATABASE_URL,
      });
      const createdUserIds: string[] = [];

      try {
        const email = `orm-${randomUUID()}@example.com`;
        const user = await db.orm.public.User.create({
          email,
          passwordHash: "orm-hash",
        });
        createdUserIds.push(user.id);

        assert.ok(user.id, "ORM should auto-generate UUID via @onCreate(uuid())");
        assert.ok(user.createdAt instanceof Date, "createdAt should be a Date");
        assert.ok(user.updatedAt instanceof Date, "ORM should auto-populate updatedAt via @onCreate(now())");

        const profile = await db.orm.public.Profile.create({
          userId: user.id,
          displayName: "ORM Artist",
          socialLinks: { twitter: "https://x.com/orm_artist" },
          isOpenForCommission: true,
        });

        const service = await db.orm.public.CommissionService.create({
          profileId: profile.id,
          title: "ORM Chibi",
          basePrice: "45.50",
          estimatedDays: 5,
        });
        assert.equal(service.basePrice, "45.50");

        const post = await db.orm.public.Post.create({
          userId: user.id,
          content: "ORM Post",
          mediaUrls: ["https://cdn.example.com/1.png"],
          copyrightAgreed: true,
        });
        assert.deepEqual(post.mediaUrls, ["https://cdn.example.com/1.png"]);

        // Test @onUpdate(now())
        await new Promise((r) => setTimeout(r, 20));
        const updatedUser = await db.orm.public.User.where((u) => u.id.eq(user.id)).update({
          isVerified: true,
        });
        assert.equal(updatedUser.isVerified, true);
        assert.ok(updatedUser.updatedAt.getTime() >= user.updatedAt.getTime());

        // Test relation include
        const fetched = await db.orm.public.User
          .where((u) => u.id.eq(user.id))
          .include("profile", (p) => p.include("commissionServices"))
          .include("posts")
          .first();
        assert.ok(fetched);
        assert.equal(fetched.profile?.displayName, "ORM Artist");
        assert.equal(fetched.profile?.commissionServices.length, 1);
        assert.equal(fetched.posts.length, 1);
      } finally {
        await cleanDatabase(createdUserIds);
        await db.close();
      }
    });
  });
});
