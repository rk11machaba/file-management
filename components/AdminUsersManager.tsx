"use client";

import { useActionState } from "react";
import {
  createEmployeeInvite,
  resendInviteAction,
  setUserStatusAction,
} from "../app/actions/adminUsers";
import { useFormStatus } from "react-dom";

export type AdminUserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  department: string | null;
  role: "user" | "admin";
  status: "invited" | "active" | "suspended";
  invited_at: string | null;
  activated_at: string | null;
  created_at: string;
};

function InviteButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
      {pending ? "Sending..." : "Create Invite"}
    </button>
  );
}

export default function AdminUsersManager({ users, message }: { users: AdminUserRow[]; message?: string }) {
  const [state, createAction] = useActionState(createEmployeeInvite, {
    error: null,
    success: null,
  });

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Create Employee Invite</h2>
        <p className="mb-4 text-sm text-slate-600">Provision users and send a password setup invite email.</p>

        <form action={createAction} className="grid gap-3 sm:grid-cols-4">
          <input
            name="email"
            type="email"
            required
            placeholder="employee@company.com"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            name="full_name"
            type="text"
            required
            placeholder="Full name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            name="department"
            type="text"
            placeholder="Department (optional)"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <div>
            <InviteButton />
          </div>
        </form>

        {message && <p className="mt-3 text-sm text-blue-700">{message}</p>}
        {state.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="mt-3 text-sm text-emerald-700">{state.success}</p>}
      </section>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Invited</th>
              <th className="px-4 py-3">Activated</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-slate-200">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{user.full_name ?? "-"}</p>
                  <p className="text-xs text-slate-600">{user.email ?? "-"}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{user.department ?? "-"}</td>
                <td className="px-4 py-3 text-slate-700">{user.role}</td>
                <td className="px-4 py-3">
                  <span className="rounded bg-slate-100 px-2 py-1 text-xs">{user.status}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">{user.invited_at ? new Date(user.invited_at).toLocaleString() : "-"}</td>
                <td className="px-4 py-3 text-slate-700">{user.activated_at ? new Date(user.activated_at).toLocaleString() : "-"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <form action={resendInviteAction}>
                      <input type="hidden" name="user_id" value={user.id} />
                      <button type="submit" className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700">
                        Resend
                      </button>
                    </form>

                    {user.status !== "active" && (
                      <form action={setUserStatusAction}>
                        <input type="hidden" name="user_id" value={user.id} />
                        <input type="hidden" name="status" value="active" />
                        <button type="submit" className="rounded bg-emerald-700 px-2 py-1 text-xs text-white">
                          Activate
                        </button>
                      </form>
                    )}

                    {user.status !== "suspended" && (
                      <form action={setUserStatusAction}>
                        <input type="hidden" name="user_id" value={user.id} />
                        <input type="hidden" name="status" value="suspended" />
                        <button type="submit" className="rounded bg-red-700 px-2 py-1 text-xs text-white">
                          Suspend
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
