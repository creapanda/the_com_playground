"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileFormState } from "@/modules/users/profile-actions";

const initialState: ProfileFormState = {};

export function ProfileForm({
  displayName,
  bio,
  website,
  openForCommission,
}: {
  displayName: string;
  bio: string;
  website: string;
  openForCommission: boolean;
}) {
  const [state, action, pending] = useActionState(saveProfile, initialState);

  return (
    <form action={action} className="space-y-5">
      <label className="block space-y-2 text-sm font-semibold text-zinc-800">
        Tên hiển thị
        <input
          name="displayName"
          defaultValue={displayName}
          required
          minLength={2}
          maxLength={60}
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
      </label>

      <label className="block space-y-2 text-sm font-semibold text-zinc-800">
        Giới thiệu
        <textarea
          name="bio"
          defaultValue={bio}
          rows={4}
          maxLength={500}
          placeholder="Chia sẻ một chút về bạn và tác phẩm của bạn…"
          className="w-full resize-y rounded-xl border border-zinc-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
      </label>

      <label className="block space-y-2 text-sm font-semibold text-zinc-800">
        Trang web
        <input
          name="website"
          type="url"
          defaultValue={website}
          maxLength={200}
          placeholder="https://…"
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
        />
      </label>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-950">
        <input
          type="checkbox"
          name="isOpenForCommission"
          defaultChecked={openForCommission}
          className="size-4 accent-violet-700"
        />
        <span>
          <span className="block font-semibold">Đang nhận yêu cầu commission</span>
          <span className="mt-0.5 block text-violet-800/75">Hiển thị trạng thái này trên hồ sơ của bạn.</span>
        </span>
      </label>

      {state.error ? <p role="alert" className="text-sm font-medium text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="text-sm font-medium text-emerald-700">{state.success}</p> : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Đang lưu…" : "Lưu hồ sơ"}
      </button>
    </form>
  );
}
