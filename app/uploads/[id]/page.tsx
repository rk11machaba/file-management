import Link from "next/link";
import { notFound } from "next/navigation";
import { downloadUploadAction } from "../../actions/uploads";
import { requireUser } from "../../../lib/auth/requireUser";

export default async function UploadDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile, supabase } = await requireUser();

  const { data: upload, error } = await supabase
    .from("uploads")
    .select(
      "id, title, description, category, tags, original_filename, storage_path, mime_type, size_bytes, checksum_sha256, created_at, uploader_id, profiles(email, full_name), upload_locations(*)",
    )
    .eq("id", id)
    .single();

  if (error || !upload) {
    notFound();
  }

  const isAdmin = profile?.role === "admin";
  if (!isAdmin && upload.uploader_id !== user.id) {
    notFound();
  }

  const profileRow = Array.isArray(upload.profiles) ? upload.profiles[0] ?? null : upload.profiles;
  const location = Array.isArray(upload.upload_locations) ? upload.upload_locations[0] ?? null : upload.upload_locations;

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Upload Details</h1>
        <Link href={isAdmin ? "/admin" : "/dashboard"} className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
          Back
        </Link>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <p className="text-sm text-slate-500">Title</p>
          <p className="text-lg font-semibold text-slate-900">{upload.title}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-slate-500">Original file</p>
            <p className="text-slate-800">{upload.original_filename}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Uploaded at</p>
            <p className="text-slate-800">{new Date(upload.created_at).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Category</p>
            <p className="text-slate-800">{upload.category ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">File size</p>
            <p className="text-slate-800">{upload.size_bytes.toLocaleString()} bytes</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Uploader</p>
            <p className="text-slate-800">{profileRow?.full_name ?? profileRow?.email ?? upload.uploader_id}</p>
          </div>
          <div>
            <p className="text-sm text-slate-500">MIME type</p>
            <p className="text-slate-800">{upload.mime_type}</p>
          </div>
        </div>

        <div>
          <p className="text-sm text-slate-500">Description</p>
          <p className="text-slate-800">{upload.description ?? "-"}</p>
        </div>

        <div>
          <p className="text-sm text-slate-500">Tags</p>
          <p className="text-slate-800">{Array.isArray(upload.tags) && upload.tags.length > 0 ? upload.tags.join(", ") : "-"}</p>
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-sm font-semibold text-slate-800">Location Evidence</p>
          <p className="text-sm text-slate-700">Source: {location?.location_source ?? "unknown"}</p>
          <p className="text-sm text-slate-700">Confidence: {location?.confidence ?? "low"}</p>
          <p className="text-sm text-slate-700">
            GPS: {location?.lat ?? "-"}, {location?.lng ?? "-"} {location?.accuracy_meters ? `(accuracy ${location.accuracy_meters.toFixed(1)}m)` : ""}
          </p>
          <p className="text-sm text-slate-700">Address: {location?.address_line ?? "-"}</p>
          <p className="text-sm text-slate-700">
            IP evidence: {location?.ip_address ?? "-"} | {location?.ip_city ?? "-"}, {location?.ip_region ?? "-"}, {location?.ip_country ?? "-"}
          </p>
          <p className="text-sm text-slate-700">ISP: {location?.isp ?? "-"}</p>
        </div>

        <div>
          <p className="mb-1 text-sm text-slate-500">Checksum (SHA-256)</p>
          <code className="block overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">{upload.checksum_sha256}</code>
        </div>

        <form action={downloadUploadAction}>
          <input type="hidden" name="upload_id" value={upload.id} />
          <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            Download File
          </button>
        </form>
      </div>
    </main>
  );
}
