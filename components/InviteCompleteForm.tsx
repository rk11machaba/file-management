"use client";

import { useActionState } from "react";
import { completeInviteAction } from "../app/actions/adminUsers";
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
    >
      {pending ? "Saving..." : "Complete Account Setup"}
    </button>
  );
}

export default function InviteCompleteForm({
  email,
  fullName,
  department,
}: {
  email: string;
  fullName?: string | null;
  department?: string | null;
}) {
  const [state, formAction] = useActionState(completeInviteAction, {
    error: null,
    success: null,
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-1 text-lg font-semibold text-slate-900">Complete Your Invite</h2>
      <p className="mb-4 text-sm text-slate-600">Set your password and confirm your profile details.</p>

      <form action={formAction} className="space-y-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <input value={email} readOnly className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm" />
        </div>

        <div>
          <label htmlFor="full_name" className="mb-1 block text-sm font-medium text-slate-700">
            Full Name
          </label>
          <input
            id="full_name"
            name="full_name"
            required
            defaultValue={fullName ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="department" className="mb-1 block text-sm font-medium text-slate-700">
            Department
          </label>
          <input
            id="department"
            name="department"
            defaultValue={department ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="Optional"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
            New Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            required
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-700">{state.success}</p>}

        <SubmitButton />
      </form>
    </div>
  );
}
