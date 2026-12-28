"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/modules/auth/session";

export type ProfileFormState = { error?: string; success?: string };

function textValue(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

export async function saveProfile(_previous: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/profile");

  const displayName = textValue(formData.get("displayName"));
  const bio = textValue(formData.get("bio"));
  const websiteInput = textValue(formData.get("website"));
  const openForCommission = formData.get("isOpenForCommission") === "on";

  if (displayName.length < 2 || displayName.length > 60) return { error: "Tên hiển thị cần có từ 2 đến 60 ký tự." };
  if (bio.length > 500) return { error: "Phần giới thiệu tối đa 500 ký tự." };
  if (websiteInput.length > 200) return { error: "Đường dẫn website tối đa 200 ký tự." };
  let socialLinks: { website: string } | null = null;
  if (websiteInput) {
    try {
      const url = new URL(websiteInput);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
      socialLinks = { website: url.toString() };
    } catch {
      return { error: "Đường dẫn cần bắt đầu bằng http:// hoặc https://." };
    }
  }

  await db.query(
    `INSERT INTO profiles (id, user_id, display_name, bio, social_links, is_open_for_commission, updated_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, now())
     ON CONFLICT (user_id) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       bio = EXCLUDED.bio,
       social_links = EXCLUDED.social_links,
       is_open_for_commission = EXCLUDED.is_open_for_commission,
       updated_at = now()`,
    [randomUUID(), session.id, displayName, bio || null, socialLinks ? JSON.stringify(socialLinks) : null, openForCommission],
  );

  revalidatePath("/profile");
  return { success: "Đã lưu hồ sơ của bạn." };
}

