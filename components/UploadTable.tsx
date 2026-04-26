import Link from "next/link";
import { downloadUploadAction } from "../app/actions/uploads";

type UploadRow = {
  id: string;
  title: string;
  original_filename: string;
  created_at: string;
  category: string | null;
  upload_locations: {
    location_source: "gps" | "ip" | "unknown";
    city: string | null;
    country: string | null;
  } | null;
};

export default function UploadTable({ uploads }: { uploads: UploadRow[] }) {
  if (uploads.length === 0) {
    return <p className="text-sm text-slate-600">No uploads yet.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
          <tr>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">File</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Location</th>
            <th className="px-4 py-3">Created</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {uploads.map((upload) => (
            <tr key={upload.id} className="border-t border-slate-200">
              <td className="px-4 py-3 font-medium text-slate-900">{upload.title}</td>
              <td className="px-4 py-3 text-slate-700">{upload.original_filename}</td>
              <td className="px-4 py-3 text-slate-700">{upload.category ?? "-"}</td>
              <td className="px-4 py-3 text-slate-700">
                <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs">{upload.upload_locations?.location_source ?? "unknown"}</span>
                {upload.upload_locations?.city ?? "Unknown"}
                {upload.upload_locations?.country ? `, ${upload.upload_locations.country}` : ""}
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
