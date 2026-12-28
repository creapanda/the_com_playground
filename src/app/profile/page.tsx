import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/modules/auth/session";
import { logoutAction } from "@/modules/auth/actions";
import { ProfileForm } from "@/modules/users/profile-form";

export const instant = false;

type ProfileRow = {
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  social_links: { website?: string } | null;
  is_open_for_commission: boolean | null;
};

type CommissionRow = {
  id: string;
  status: string;
  created_at: Date;
  role: "client" | "artist";
  other_party: string;
  service_title: string | null;
};

const statusNames: Record<string, string> = {
  PENDING: "Đang chờ",
  ACCEPTED: "Đã chấp nhận",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const session = await getSession();
  if (!session) redirect("/login?next=/profile");

  const [profileResult, statsResult, commissionsResult, params] = await Promise.all([
    db.query<ProfileRow>(
      `SELECT display_name, avatar_url, bio, social_links, is_open_for_commission
       FROM profiles WHERE user_id = $1`,
      [session.id],
    ),
    db.query<{ post_count: string; comments_count: string; likes_received: string }>(
      `SELECT
         (SELECT count(*) FROM posts WHERE user_id = $1 AND deleted_at IS NULL) AS post_count,
         (SELECT count(*) FROM comments WHERE user_id = $1 AND deleted_at IS NULL) AS comments_count,
         (SELECT count(*) FROM likes l JOIN posts p ON p.id = l.post_id
           WHERE p.user_id = $1 AND p.deleted_at IS NULL) AS likes_received`,
      [session.id],
    ),
    db.query<CommissionRow>(
      `SELECT cr.id, cr.status, cr.created_at,
              CASE WHEN cr.client_id = $1 THEN 'client' ELSE 'artist' END AS role,
              COALESCE(other_profile.display_name, 'Thành viên') AS other_party,
              cs.title AS service_title
       FROM commission_requests cr
       LEFT JOIN users other_user ON other_user.id =
         CASE WHEN cr.client_id = $1 THEN cr.artist_id ELSE cr.client_id END
       LEFT JOIN profiles other_profile ON other_profile.user_id = other_user.id
       LEFT JOIN commission_services cs ON cs.id = cr.service_id
       WHERE cr.client_id = $1 OR cr.artist_id = $1
       ORDER BY cr.created_at DESC
       LIMIT 8`,
      [session.id],
    ),
    searchParams,
  ]);

  const profile = profileResult.rows[0];
  const stats = statsResult.rows[0] ?? { post_count: "0", comments_count: "0", likes_received: "0" };
  const displayName = profile?.display_name || session.displayName || session.email.split("@")[0];
  const initials = displayName.trim().slice(0, 1).toLocaleUpperCase("vi-VN");
  const avatarResult = Array.isArray(params.avatar) ? params.avatar[0] : params.avatar ?? "";
  const avatarMessage = ({
    updated: "Đã cập nhật ảnh đại diện.",
    missing: "Hãy chọn một ảnh trước khi tải lên.",
    "too-large": "Ảnh phải nhỏ hơn 2 MB.",
    invalid: "Chỉ nhận ảnh PNG, JPEG hoặc WebP hợp lệ.",
  } as Record<string, string>)[avatarResult];
  const hasStats = stats && (Number(stats.post_count) + Number(stats.comments_count) + Number(stats.likes_received) > 0);

  return (
    <main className="min-h-screen bg-[#f7f5fb] px-4 py-8 text-zinc-900 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-sm font-semibold text-violet-700 hover:text-violet-900">← Về trang chủ</Link>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Hồ sơ của bạn</h1>
            <p className="mt-2 text-zinc-600">Quản lý thông tin cá nhân và hoạt động cộng đồng.</p>
          </div>
          <form action={logoutAction}>
            <button className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
              Đăng xuất
            </button>
          </form>
        </header>

        {avatarMessage ? (
          <p role="status" className="mb-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            {avatarMessage}
          </p>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <aside className="space-y-6">
            <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-4">
                {profile?.avatar_url ? (
                  // Local uploads are served from this app's public directory.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt={`Ảnh đại diện của ${displayName}`} className="size-20 rounded-2xl object-cover ring-1 ring-zinc-200" />
                ) : (
                  <div aria-label={`Ảnh đại diện của ${displayName}`} className="grid size-20 place-items-center rounded-2xl bg-violet-100 text-3xl font-bold text-violet-800">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-bold">{displayName}</h2>
                  <p className="mt-1 truncate text-sm text-zinc-500">{session.email}</p>
                  <span className="mt-2 inline-flex rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600">
                    {session.role === "ADMIN" ? "Quản trị viên" : "Thành viên"}
                  </span>
                </div>
              </div>

              {profile?.bio ? <p className="mt-6 whitespace-pre-wrap text-sm leading-6 text-zinc-600">{profile.bio}</p> : null}
              {profile?.social_links?.website ? (
                <a href={profile.social_links.website} target="_blank" rel="noreferrer" className="mt-4 inline-block break-all text-sm font-semibold text-violet-700 hover:underline">
                  {profile.social_links.website}
                </a>
              ) : null}
              {profile?.is_open_for_commission ? (
                <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <span className="size-2 rounded-full bg-emerald-500" /> Đang nhận commission
                </p>
              ) : null}

              <div className="mt-7 border-t border-zinc-100 pt-6">
                <h3 className="text-sm font-semibold">Ảnh đại diện</h3>
                <p className="mt-1 text-xs leading-5 text-zinc-500">PNG, JPEG hoặc WebP · tối đa 2 MB</p>
                <form action="/api/profile/avatar" method="post" encType="multipart/form-data" className="mt-4 flex flex-col gap-3">
                  <input
                    type="file"
                    name="avatar"
                    accept="image/png,image/jpeg,image/webp"
                    required
                    className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:font-semibold file:text-violet-800 hover:file:bg-violet-100"
                  />
                  <button className="self-start rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold hover:bg-zinc-50">Tải ảnh lên</button>
                </form>
              </div>
            </div>

            {hasStats ? (
              <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-8">
                <h2 className="font-bold">Hoạt động cộng đồng</h2>
                <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                  <Stat value={stats.post_count} label="Bài viết" />
                  <Stat value={stats.comments_count} label="Bình luận" />
                  <Stat value={stats.likes_received} label="Lượt thích" />
                </div>
              </div>
            ) : null}
          </aside>

          <div className="space-y-6">
            <section className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Thông tin cá nhân</p>
                <h2 className="mt-2 text-xl font-bold">Chỉnh sửa hồ sơ</h2>
              </div>
              <ProfileForm
                displayName={displayName}
                bio={profile?.bio ?? ""}
                website={profile?.social_links?.website ?? ""}
                openForCommission={profile?.is_open_for_commission ?? false}
              />
            </section>

            {commissionsResult.rows.length ? (
              <section className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Lịch sử hoạt động</p>
                    <h2 className="mt-2 text-xl font-bold">Yêu cầu commission</h2>
                  </div>
                  <span className="text-xs text-zinc-500">8 gần đây nhất</span>
                </div>
                <ul className="divide-y divide-zinc-100">
                  {commissionsResult.rows.map((item: CommissionRow) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                      <div>
                        <p className="font-semibold">{item.service_title || "Yêu cầu commission"}</p>
                        <p className="mt-1 text-sm text-zinc-500">
                          {item.role === "client" ? "Nghệ sĩ" : "Khách hàng"}: {item.other_party} · {new Date(item.created_at).toLocaleDateString("vi-VN")}
                        </p>
                      </div>
                      <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700">
                        {statusNames[item.status] ?? item.status}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-xs leading-5 text-zinc-500">Hệ thống hiện chưa lưu thanh toán, vì vậy phần này hiển thị yêu cầu và trạng thái commission.</p>
              </section>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-zinc-50 px-2 py-4">
      <p className="text-xl font-bold text-zinc-900">{Number(value).toLocaleString("vi-VN")}</p>
      <p className="mt-1 text-xs text-zinc-500">{label}</p>
    </div>
  );
}
