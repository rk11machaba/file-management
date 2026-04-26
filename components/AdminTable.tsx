import Link from "next/link";
import { downloadUploadAction } from "../app/actions/uploads";

export type AdminUploadRow = {
  id: string;
  title: string;
  original_filename: string;
  created_at: string;
  profiles: {
    email: string | null;
    full_name: string | null;
  } | null;
  upload_locations: {
    location_source: "gps" | "ip" | "unknown";
    confidence: "high" | "medium" | "low";
    city: string | null;
    region: string | null;
    country: string | null;
    ip_city: string | null;
    ip_region: string | null;
    ip_country: string | null;
    isp: string | null;
    accuracy_meters: number | null;
  } | null;
};

export default function AdminTable({ uploads }: { uploads: AdminUploadRow[] }) {
  if (uploads.length === 0) {
    return <p className="text-sm text-slate-600">No matching uploads.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
          <tr>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Uploader</th>
            <th className="px-4 py-3">Evidence</th>
            <th className="px-4 py-3">Location</th>
            <th className="px-4 py-3">Network</th>
            <th className="px-4 py-3">Created</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {uploads.map((upload) => (
            <tr key={upload.id} className="border-t border-slate-200 align-top">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-900">{upload.title}</p>
                <p className="text-xs text-slate-600">{upload.original_filename}</p>
              </td>
              <td className="px-4 py-3 text-slate-700">
                <p>{upload.profiles?.full_name ?? "-"}</p>
                <p className="text-xs text-slate-600">{upload.profiles?.email ?? "-"}</p>
              </td>
              <td className="px-4 py-3 text-slate-700">
                <p>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      upload.upload_locations?.location_source === "gps"
                        ? "bg-emerald-100 text-emerald-700"
                        : upload.upload_locations?.location_source === "ip"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {upload.upload_locations?.location_source ?? "unknown"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600">confidence: {upload.upload_locations?.confidence ?? "low"}</p>
              </td>
              <td className="px-4 py-3 text-slate-700">
                <p>
                  {upload.upload_locations?.city ?? "-"}
                  {upload.upload_locations?.country ? `, ${upload.upload_locations.country}` : ""}
                </p>
                <p className="text-xs text-slate-600">{upload.upload_locations?.region ?? ""}</p>
                <p className="text-xs text-slate-600">
                  {upload.upload_locations?.accuracy_meters
                    ? `GPS accuracy ${upload.upload_locations.accuracy_meters.toFixed(1)}m`
                    : ""}
                </p>
              </td>
              <td className="px-4 py-3 text-slate-700">
                <p>{upload.upload_locations?.isp ?? "-"}</p>
                <p className="text-xs text-slate-600">
                  {upload.upload_locations?.ip_city ?? ""}
                  {upload.upload_locations?.ip_country ? `, ${upload.upload_locations.ip_country}` : ""}
                </p>
              </td>
              <td className="px-4 py-3 text-slate-700">{new Date(upload.created_at).toLocaleString()}</td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <Link href={`/uploads/${upload.id}`} className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700">
                    View
                  </Link>
                  <form action={downloadUploadAction}>
                    <input type="hidden" name="upload_id" value={upload.id} />
                    <button type="submit" className="rounded bg-slate-900 px-2 py-1 text-xs text-white">
                      Download
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
