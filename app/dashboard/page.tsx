import Link from "next/link";
import { redirect } from "next/navigation";
import UploadForm from "../../components/UploadForm";
import UploadTable from "../../components/UploadTable";
import { logoutAction } from "../actions/auth";
import { requireUser } from "../../lib/auth/requireUser";

export default async function DashboardPage() {
  const { user, profile, supabase } = await requireUser();

  if (profile?.status === "invited") {
    redirect("/invite");
  }

  const { data: uploads, error } = await supabase
    .from("uploads")
    .select("id, title, original_filename, created_at, category, upload_locations(location_source, city, country)")
    .order("created_at", { ascending: false });

  const normalizedUploads = (uploads ?? []).map((upload) => ({
    ...upload,
    upload_locations: Array.isArray(upload.upload_locations) ? upload.upload_locations[0] ?? null : upload.upload_locations,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600">
            Signed in as {profile?.full_name || profile?.email || user.email} ({profile?.role ?? "user"} | {profile?.status ?? "active"})
          </p>
        </div>

        <div className="flex gap-2">
          {profile?.role === "admin" && (
            <Link href="/admin" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
              Admin View
            </Link>
          )}
          <form action={logoutAction}>
            <button type="submit" className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
              Logout
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <UploadForm />

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Your Uploads</h2>
          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Failed to load uploads: {error.message}</p>
          ) : (
            <UploadTable uploads={normalizedUploads as never[]} />
          )}
        </section>
      </div>
    </main>
  );
}
