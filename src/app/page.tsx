import Link from "next/link";
import { getSession } from "@/modules/auth/session";

export const instant = false;

export default async function Home() {
  const user = await getSession();

  return (
    <main className="flex min-h-screen flex-col bg-[#f7f5f0] text-[#18352d]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <Link href="/" className="text-xl font-bold tracking-tight">tụ hội<span className="text-[#d87952]">.</span></Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-3 text-sm font-semibold">
          {user ? (
            <>
              <span className="hidden text-[#61726b] sm:inline">Xin chào, {user.displayName ?? user.email}</span>
              <Link href="/profile" className="rounded-full bg-[#18352d] px-5 py-2.5 text-white hover:bg-[#285347]">Hồ sơ của tôi</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-4 py-2.5 hover:bg-white">Đăng nhập</Link>
              <Link href="/register" className="rounded-full bg-[#18352d] px-5 py-2.5 text-white hover:bg-[#285347]">Tạo tài khoản</Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-14 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
        <div className="max-w-2xl">
          <p className="mb-5 inline-flex rounded-full bg-[#e7eee7] px-4 py-2 text-sm font-semibold text-[#426d59]">Không gian dành cho cộng đồng sáng tạo</p>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight sm:text-7xl">Gặp nhau qua những điều bạn <span className="text-[#d87952]">yêu thích.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[#61726b]">Tạo hồ sơ của bạn, chia sẻ tác phẩm và tìm những người cùng sở thích. Bắt đầu bằng một tài khoản đơn giản, an toàn.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href={user ? "/profile" : "/register"} className="rounded-full bg-[#18352d] px-7 py-3.5 font-semibold text-white shadow-sm hover:bg-[#285347]">{user ? "Mở hồ sơ" : "Tham gia cộng đồng"}</Link>
            <Link href={user ? "/account/security" : "/login"} className="rounded-full border border-[#cbd5cd] px-7 py-3.5 font-semibold hover:bg-white">{user ? "Cài đặt tài khoản" : "Tôi đã có tài khoản"}</Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md rounded-[2rem] bg-[#dfe9df] p-5 sm:p-7">
          <div className="absolute -right-3 -top-3 h-20 w-20 rounded-full bg-[#e8b487]" aria-hidden="true" />
          <div className="relative rounded-[1.5rem] bg-white p-6 shadow-[0_18px_55px_-30px_rgba(24,53,45,0.45)] sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f5ded0] text-xl font-bold text-[#a9583b]" aria-hidden="true">M</div>
              <div><p className="font-semibold">Minh Anh</p><p className="mt-1 text-sm text-[#718078]">Họa sĩ minh họa</p></div>
            </div>
            <p className="mt-6 text-sm leading-6 text-[#61726b]">Một hồ sơ cá nhân giúp mọi người biết bạn là ai, xem tác phẩm và dễ dàng kết nối.</p>
            <div className="mt-6 grid grid-cols-3 gap-3" aria-label="Minh họa nội dung hồ sơ">
              <div className="aspect-square rounded-2xl bg-[#e5c4ac]" />
              <div className="aspect-square rounded-2xl bg-[#c7d5c8]" />
              <div className="aspect-square rounded-2xl bg-[#e9d9a8]" />
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-[#edf0ec] pt-5 text-sm"><span className="text-[#718078]">Hồ sơ cá nhân</span><span className="font-semibold text-[#426d59]">Sẵn sàng kết nối ↗</span></div>
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-6 pb-8 text-sm text-[#718078] sm:px-10">Tụ Hội · Không gian sáng tạo của bạn.</footer>
    </main>
  );
}
