import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const cookieName = "community_session";
const sessionDays = 14;

export type SessionView = {
  id: string;
  created_at: Date;
  expires_at: Date;
  is_current: boolean;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000);
  // Keep other active devices signed in; only remove expired rows during login.
  await db.query("DELETE FROM sessions WHERE expires_at <= now()");
  await db.query(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)",
    [randomUUID(), userId, hashToken(token), expiresAt],
  );

  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getSession() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || token.length > 128) return null;

  const { rows } = await db.query<{
    id: string;
    email: string;
    role: "MEMBER" | "ADMIN";
    display_name: string | null;
  }>(
    `SELECT u.id, u.email, u.role, p.display_name
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE s.token_hash = $1 AND s.expires_at > now()
       AND u.status = 'ACTIVE' AND u.deleted_at IS NULL`,
    [hashToken(token)],
  );

  const user = rows[0];
  return user ? { id: user.id, email: user.email, role: user.role, displayName: user.display_name } : null;
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (token) await db.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  cookieStore.delete(cookieName);
}

export async function deleteUserSessions(userId: string) {
  await db.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
}

export async function getUserSessions(userId: string): Promise<SessionView[]> {
  const token = (await cookies()).get(cookieName)?.value;
  const currentHash = token && token.length <= 128 ? hashToken(token) : null;
  const { rows } = await db.query<SessionView>(
    `SELECT id, created_at, expires_at, token_hash = $2::char(64) AS is_current
     FROM sessions
     WHERE user_id = $1 AND expires_at > now()
     ORDER BY created_at DESC`,
    [userId, currentHash],
  );
  return rows;
}

export async function deleteOtherSessions(userId: string) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || token.length > 128) return;
  await db.query("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2::char(64)", [userId, hashToken(token)]);
}
