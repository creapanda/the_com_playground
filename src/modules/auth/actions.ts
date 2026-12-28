"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, normalizeEmail, verifyPassword } from "./credentials";
import { createSession, deleteCurrentSession, deleteOtherSessions, deleteUserSessions, getSession } from "./session";

export type AuthActionState = { error?: string };

function textField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function secretField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function validEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password: string) {
  return password.length >= 10 && password.length <= 128;
}

export async function registerAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const displayName = textField(formData, "displayName");
  const email = normalizeEmail(textField(formData, "email"));
  const password = secretField(formData, "password");

  if (displayName.length < 2 || displayName.length > 60) return { error: "Tên hiển thị cần có từ 2 đến 60 ký tự." };
  if (!validEmail(email)) return { error: "Vui lòng nhập địa chỉ email hợp lệ." };
  if (!validPassword(password)) return { error: "Mật khẩu cần có từ 10 đến 128 ký tự." };

  const userId = randomUUID();
  const profileId = randomUUID();
  const passwordHash = await hashPassword(password);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)",
      [userId, email, passwordHash],
    );
    await client.query(
      "INSERT INTO profiles (id, user_id, display_name) VALUES ($1, $2, $3)",
      [profileId, userId, displayName],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return { error: "Không thể tạo tài khoản với thông tin này. Hãy kiểm tra email hoặc thử đăng nhập." };
    }
    throw error;
  } finally {
    client.release();
  }

  await createSession(userId);
  redirect("/profile");
}

export async function loginAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = normalizeEmail(textField(formData, "email"));
  const password = secretField(formData, "password");
  if (!validEmail(email) || password.length === 0 || password.length > 128) {
    return { error: "Email hoặc mật khẩu không chính xác." };
  }

  const { rows } = await db.query<{ id: string; password_hash: string; status: string; deleted_at: Date | null }>(
    "SELECT id, password_hash, status, deleted_at FROM users WHERE lower(email) = $1 LIMIT 1",
    [email],
  );
  const user = rows[0];
  const passwordMatches = await verifyPassword(password, user?.password_hash ?? null);
  if (!user || !passwordMatches || user.status !== "ACTIVE" || user.deleted_at) {
    return { error: "Email hoặc mật khẩu không chính xác." };
  }

  await createSession(user.id);
  redirect("/profile");
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/login");
}

export async function changePasswordAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const user = await getSession();
  if (!user) redirect("/login");

  const currentPassword = secretField(formData, "currentPassword");
  const newPassword = secretField(formData, "newPassword");
  const confirmPassword = secretField(formData, "confirmPassword");
  if (!validPassword(newPassword)) return { error: "Mật khẩu mới cần có từ 10 đến 128 ký tự." };
  if (newPassword !== confirmPassword) return { error: "Hai mật khẩu mới không khớp." };
  if (currentPassword === newPassword) return { error: "Vui lòng chọn mật khẩu khác mật khẩu hiện tại." };

  const { rows } = await db.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
    return { error: "Mật khẩu hiện tại không chính xác." };
  }

  await db.query("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [await hashPassword(newPassword), user.id]);
  await deleteUserSessions(user.id);
  await createSession(user.id);
  redirect("/account/security?updated=1");
}

export async function revokeOtherSessionsAction() {
  const user = await getSession();
  if (!user) redirect("/login");
  await deleteOtherSessions(user.id);
  redirect("/account/security?revoked=1");
}
