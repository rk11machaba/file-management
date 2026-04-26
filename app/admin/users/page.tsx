import Link from "next/link";
import { requireAdmin } from "../../../lib/auth/requireAdmin";
import AdminUsersManager, { type AdminUserRow } from "../../../components/AdminUsersManager";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;

  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, department, role, status, invited_at, activated_at, created_at")
    .neq("role", "admin")
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin User Management</h1>
          <p className="text-sm text-slate-600">Invite employees, resend setup links, and manage account status.</p>
        </div>

        <div className="flex gap-2">
          <Link href="/admin/audit" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Audit Logs
          </Link>
          <Link href="/admin" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Back to Admin Console
          </Link>
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Failed to load users: {error.message}</p>
      ) : (
        <AdminUsersManager users={(users ?? []) as AdminUserRow[]} message={params.message} />
      )}
    </main>
  );
}
