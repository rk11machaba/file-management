import Link from "next/link";
import { requireAdmin } from "../../../lib/auth/requireAdmin";

type AuditSearchParams = {
  q?: string;
  action?: string;
};

type AuditLogRow = {
  id: number;
  actor_id: string | null;
  action: string;
  upload_id: string | null;
  ip_address: string | null;
  created_at: string;
  details: Record<string, unknown> | null;
};

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<AuditSearchParams>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;

  const { data: logs, error } = await supabase
    .from("audit_logs")
    .select("id, actor_id, action, upload_id, ip_address, created_at, details")
    .order("created_at", { ascending: false })
    .limit(300);

  const auditLogs = (logs ?? []) as AuditLogRow[];

  const actorIds = Array.from(new Set(auditLogs.map((log) => log.actor_id).filter(Boolean))) as string[];
  const uploadIds = Array.from(new Set(auditLogs.map((log) => log.upload_id).filter(Boolean))) as string[];

  const [{ data: actorRows }, { data: uploadRows }] = await Promise.all([
    actorIds.length
      ? supabase.from("profiles").select("id, email, full_name").in("id", actorIds)
      : Promise.resolve({ data: [] as { id: string; email: string | null; full_name: string | null }[] }),
    uploadIds.length
      ? supabase.from("uploads").select("id, title, original_filename").in("id", uploadIds)
      : Promise.resolve({ data: [] as { id: string; title: string; original_filename: string }[] }),
  ]);

  const actorById = new Map((actorRows ?? []).map((row) => [row.id, row]));
  const uploadById = new Map((uploadRows ?? []).map((row) => [row.id, row]));

  const q = (params.q ?? "").trim().toLowerCase();
  const actionFilter = (params.action ?? "").trim();

  const filtered = auditLogs.filter((log) => {
    if (actionFilter && log.action !== actionFilter) {
      return false;
    }

    if (!q) {
      return true;
    }

    const actor = log.actor_id ? actorById.get(log.actor_id) : null;
    const upload = log.upload_id ? uploadById.get(log.upload_id) : null;

    const detailsText = log.details ? JSON.stringify(log.details).toLowerCase() : "";
    const haystack = [
      log.action,
      log.ip_address ?? "",
      actor?.email ?? "",
      actor?.full_name ?? "",
      upload?.title ?? "",
      upload?.original_filename ?? "",
      detailsText,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });

  const actionOptions = Array.from(new Set(auditLogs.map((log) => log.action))).sort();

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Audit Logs</h1>
          <p className="text-sm text-slate-600">Security and lifecycle event trail for uploads and user management.</p>
        </div>

        <div className="flex gap-2">
          <Link href="/admin/users" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Manage Users
          </Link>
          <Link href="/admin" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Back to Admin
          </Link>
        </div>
      </div>

      <form className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_220px_auto]">
        <input
          type="text"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search actor, action, IP, upload, or details"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="action"
          defaultValue={params.action ?? ""}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All actions</option>
          {actionOptions.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Apply Filters
        </button>
      </form>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Failed to load logs: {error.message}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => {
                const actor = log.actor_id ? actorById.get(log.actor_id) : null;
                const upload = log.upload_id ? uploadById.get(log.upload_id) : null;

                return (
                  <tr key={log.id} className="border-t border-slate-200 align-top">
                    <td className="px-4 py-3 text-slate-700">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">{log.action}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{actor?.full_name ?? "-"}</p>
                      <p className="text-xs text-slate-600">{actor?.email ?? log.actor_id ?? "-"}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{upload?.title ?? "-"}</p>
                      <p className="text-xs text-slate-600">{upload?.original_filename ?? log.upload_id ?? "-"}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{log.ip_address ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <code className="block max-w-[360px] overflow-x-auto text-xs">
                        {log.details ? JSON.stringify(log.details) : "-"}
                      </code>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
