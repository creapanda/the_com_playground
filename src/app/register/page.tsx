import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";
import { RegisterForm } from "@/modules/auth/forms";

export const instant = false;

export default async function RegisterPage() {
  if (await getSession()) redirect("/profile");
  return (
    <main className="flex flex-1 items-center justify-center bg-[#f7f6fb] px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-zinc-200/70 bg-white p-8 shadow-[0_24px_80px_-45px_rgba(65,45,110,0.45)] sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-violet-700">Cộng đồng</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-950">Tạo tài khoản</h1>
        <p className="mt-2 mb-8 text-sm leading-6 text-zinc-600">Tham gia cộng đồng và thiết lập hồ sơ nghệ sĩ của bạn.</p>
        <RegisterForm />
      </section>
    </main>
  );
}
