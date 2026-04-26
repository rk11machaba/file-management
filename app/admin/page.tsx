import Link from "next/link";
import AdminTable, { type AdminUploadRow } from "../../components/AdminTable";
import { logoutAction } from "../actions/auth";
import { requireAdmin } from "../../lib/auth/requireAdmin";

type AdminSearchParams = {
  q?: string;
  source?: "gps" | "ip" | "unknown";
  period?: "all" | "today" | "7d" | "30d";
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<AdminSearchParams>;
}) {
  const { profile, supabase } = await requireAdmin();
  const params = await searchParams;

  const { data: uploads, error } = await supabase
    .from("uploads")
    .select(
      "id, title, original_filename, created_at, profiles(email, full_name), upload_locations(location_source, confidence, city, region, country, ip_city, ip_region, ip_country, isp, accuracy_meters)",
    )
    .order("created_at", { ascending: false });

  const q = params.q?.toLowerCase().trim() ?? "";
  const sourceFilter = params.source ?? "";
  const period = params.period ?? "all";

  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const cutoffByPeriod: Record<"all" | "today" | "7d" | "30d", Date | null> = {
    all: null,
    today: dayStart,
    "7d": new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    "30d": new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
  };
  const selectedCutoff = cutoffByPeriod[period];

  const normalizedUploads = (uploads ?? []).map((upload) => ({
    ...upload,
    profiles: Array.isArray(upload.profiles) ? upload.profiles[0] ?? null : upload.profiles,
    upload_locations: Array.isArray(upload.upload_locations) ? upload.upload_locations[0] ?? null : upload.upload_locations,
  }));

  const totalUploads = normalizedUploads.length;
  const gpsUploads = normalizedUploads.filter((item) => item.upload_locations?.location_source === "gps").length;
  const ipUploads = normalizedUploads.filter((item) => item.upload_locations?.location_source === "ip").length;
  const unknownUploads = normalizedUploads.filter((item) => item.upload_locations?.location_source === "unknown").length;
  const highConfidenceCount = normalizedUploads.filter((item) => item.upload_locations?.confidence === "high").length;
  const uniqueUploaders = new Set(normalizedUploads.map((item) => item.profiles?.email ?? item.id)).size;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const uploadsToday = normalizedUploads.filter((item) => new Date(item.created_at) >= todayStart).length;

  const filtered = (normalizedUploads as AdminUploadRow[]).filter((item) => {
    if (selectedCutoff && new Date(item.created_at) < selectedCutoff) {
      return false;
    }

    if (sourceFilter && item.upload_locations?.location_source !== sourceFilter) {
      return false;
    }

    if (!q) {
      return true;
    }

    const haystack = [item.title, item.original_filename, item.profiles?.email, item.profiles?.full_name]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Console</h1>
          <p className="text-sm text-slate-600">
            Role: {profile?.role} | Operational view of uploads, evidence quality, and uploader activity.
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/admin/audit" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Audit Logs
          </Link>
          <Link href="/admin/users" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Manage Users
          </Link>
          <Link href="/dashboard" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Back to Dashboard
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
              Logout
            </button>
          </form>
        </div>
      </div>

      <section className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">Total Uploads</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalUploads}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">Uploads Today</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{uploadsToday}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">Unique Uploaders</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{uniqueUploaders}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">GPS Evidence</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{gpsUploads}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">IP Evidence</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{ipUploads}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">High Confidence</p>
          <p className="mt-1 text-2xl font-bold text-indigo-700">{highConfidenceCount}</p>
        </div>
      </section>

      <form className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_160px_160px_auto]">
        <input
          type="text"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search title, file, or uploader"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="source"
          defaultValue={params.source ?? ""}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All sources</option>
          <option value="gps">GPS</option>
          <option value="ip">IP</option>
          <option value="unknown">Unknown</option>
        </select>
        <select
          name="period"
          defaultValue={period}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All time</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
        <div className="flex gap-2">
          <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            Apply Filters
          </button>
          <Link href="/admin" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
            Reset
          </Link>
          <Link
            href={`/admin/export?q=${encodeURIComponent(params.q ?? "")}&source=${encodeURIComponent(params.source ?? "")}&period=${encodeURIComponent(period)}`}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Export CSV
          </Link>
        </div>
      </form>

      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded bg-slate-200 px-2 py-1 text-slate-700">Unknown evidence: {unknownUploads}</span>
        {sourceFilter && <span className="rounded bg-blue-100 px-2 py-1 text-blue-700">Source filter: {sourceFilter}</span>}
        {q && <span className="rounded bg-blue-100 px-2 py-1 text-blue-700">Search: {q}</span>}
        {period !== "all" && <span className="rounded bg-blue-100 px-2 py-1 text-blue-700">Period: {period}</span>}
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Failed to load admin uploads: {error.message}</p>
      ) : (
        <AdminTable uploads={filtered as never[]} />
      )}
    </main>
  );
}
