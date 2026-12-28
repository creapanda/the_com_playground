import { logoutAction, revokeOtherSessionsAction } from "@/modules/auth/actions";
import { ChangePasswordForm } from "@/modules/auth/forms";
import { requireUser } from "@/modules/auth/access";
import { getUserSessions, type SessionView } from "@/modules/auth/session";

export const instant = false;

export default async function SecurityPage({ searchParams }: PageProps<"/account/security">) {
  const user = await requireUser();
  const params = await searchParams;
  const sessions = await getUserSessions(user.id);
  return (
    <main className="flex flex-1 justify-center bg-[#f7f6fb] px-5 py-12">
      <section className="w-full max-w-xl self-start rounded-3xl border border-zinc-200/70 bg-white p-8 shadow-[0_24px_80px_-45px_rgba(65,45,110,0.45)] sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-violet-700">Bảo mật tài khoản</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-950">Quản lý mật khẩu</h1>
        <p className="mt-2 mb-8 text-sm leading-6 text-zinc-600">Đổi mật khẩu sẽ đăng xuất các phiên khác. Thiết bị này vẫn được đăng nhập.</p>
        {params.updated === "1" && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Đã cập nhật mật khẩu.</p>}
        {params.revoked === "1" && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Đã đăng xuất các phiên khác.</p>}
        <ChangePasswordForm />
        <section className="mt-10 border-t border-zinc-100 pt-7" aria-labelledby="sessions-heading">
          <h2 id="sessions-heading" className="text-lg font-semibold text-zinc-950">Phiên đăng nhập</h2>
          <p className="mt-1 text-sm leading-6 text-zinc-600">Các phiên đang hoạt động trên tài khoản {user.email}.</p>
          <ul className="mt-4 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
            {sessions.map((session: SessionView) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-zinc-900">{session.is_current ? "Thiết bị hiện tại" : "Phiên đăng nhập khác"}</p>
                  <p className="mt-1 text-zinc-600">Bắt đầu {new Date(session.created_at).toLocaleString("vi-VN")} · Hết hạn {new Date(session.expires_at).toLocaleString("vi-VN")}</p>
                </div>
                {session.is_current && <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Đang dùng</span>}
              </li>
            ))}
          </ul>
          {sessions.filter((session: SessionView) => !session.is_current).length > 0 && (
            <form action={revokeOtherSessionsAction} className="mt-4">
              <button className="text-sm font-semibold text-rose-700 underline decoration-rose-200 underline-offset-4 hover:text-rose-900" type="submit">Đăng xuất khỏi các phiên khác</button>
            </form>
          )}
        </section>
        <form action={logoutAction} className="mt-8 border-t border-zinc-100 pt-6">
          <button className="text-sm font-semibold text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-violet-700" type="submit">Đăng xuất thiết bị này</button>
        </form>
      </section>
    </main>
  );
}
