import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { getSession } from "@/modules/auth/session";

const maxAvatarBytes = 2 * 1024 * 1024;

function redirectTo(result: string) {
  return new Response(null, { status: 303, headers: { Location: `/profile?avatar=${result}` } });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response(null, { status: 303, headers: { Location: "/login?next=/profile" } });

  const contentLength = Number(request.headers.get("content-length"));
  if (!Number.isFinite(contentLength) || contentLength <= 0) {
    return redirectTo("invalid");
  }
  if (contentLength > maxAvatarBytes + 64 * 1024) {
    return redirectTo("too-large");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectTo("invalid");
  }

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) return redirectTo("missing");
  if (file.size > maxAvatarBytes) return redirectTo("too-large");

  const bytes = Buffer.from(await file.arrayBuffer());
  const formats = [
    { mime: "image/png", extension: "png", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
    { mime: "image/jpeg", extension: "jpg", magic: [0xff, 0xd8, 0xff] },
    { mime: "image/webp", extension: "webp", magic: [0x52, 0x49, 0x46, 0x46] },
  ];
  const format = formats.find((candidate) => candidate.magic.every((byte, index) => bytes[index] === byte));
  if (!format || file.type !== format.mime) return redirectTo("invalid");
  if (format.extension === "webp" && bytes.toString("ascii", 8, 12) !== "WEBP") {
    return redirectTo("invalid");
  }

  const fileName = `${randomUUID()}.${format.extension}`;
  const directory = path.join(process.cwd(), "public", "uploads", "avatars");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, fileName), bytes, { flag: "wx" });
  const avatarUrl = `/uploads/avatars/${fileName}`;

  try {
    await db.query(
      `INSERT INTO profiles (id, user_id, display_name, avatar_url, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (user_id) DO UPDATE SET avatar_url = EXCLUDED.avatar_url, updated_at = now()`,
      [randomUUID(), session.id, session.displayName ?? session.email.split("@")[0], avatarUrl],
    );
  } catch (error) {
    await unlink(path.join(directory, fileName)).catch(() => undefined);
    throw error;
  }

  return redirectTo("updated");
}
