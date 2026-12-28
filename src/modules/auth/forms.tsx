"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePasswordAction, loginAction, registerAction, type AuthActionState } from "./actions";

const initialState: AuthActionState = {};

function AuthError({ message }: { message?: string }) {
  return message ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{message}</p> : null;
}

function Field({ label, name, type = "text", autoComplete, minLength }: { label: string; name: string; type?: string; autoComplete: string; minLength?: number }) {
  return (
    <label className="grid gap-2 text-sm font-medium text-zinc-700">
      {label}
      <input
        className="h-12 rounded-xl border border-zinc-200 bg-white px-4 text-base text-zinc-950 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        name={name}
        type={type}
        autoComplete={autoComplete}
        minLength={minLength}
        required
      />
    </label>
  );
}

function SubmitButton({ children }: { children: string }) {
  return <button className="h-12 rounded-xl bg-violet-700 px-5 font-semibold text-white transition hover:bg-violet-800 focus:outline-none focus:ring-4 focus:ring-violet-200" type="submit">{children}</button>;
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initialState);
  return (
    <form action={action} className="grid gap-5">
      <AuthError message={state.error} />
      <Field label="Tên hiển thị" name="displayName" autoComplete="name" minLength={2} />
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="new-password" minLength={10} />
      <SubmitButton>{pending ? "Đang tạo tài khoản…" : "Tạo tài khoản"}</SubmitButton>
      <p className="text-center text-sm text-zinc-600">Đã có tài khoản? <Link className="font-semibold text-violet-700 hover:underline" href="/login">Đăng nhập</Link></p>
    </form>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);
  return (
    <form action={action} className="grid gap-5">
      <AuthError message={state.error} />
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" />
      <SubmitButton>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</SubmitButton>
      <p className="text-center text-sm text-zinc-600">Bạn mới tham gia? <Link className="font-semibold text-violet-700 hover:underline" href="/register">Tạo tài khoản</Link></p>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, initialState);
  return (
    <form action={action} className="grid gap-5">
      <AuthError message={state.error} />
      <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" />
      <Field label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" minLength={10} />
      <Field label="Nhập lại mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} />
      <SubmitButton>{pending ? "Đang cập nhật…" : "Đổi mật khẩu"}</SubmitButton>
    </form>
  );
}
