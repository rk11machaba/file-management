import Link from "next/link";
import { getSupabaseServerClient } from "../lib/supabase/server";

export default async function Home() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">WorkDocs MVP</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">File Management System</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Secure uploads, personal file visibility, and admin-level auditability with GPS/IP location evidence.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {!user && (
            <Link href="/auth" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              Sign In / Register
            </Link>
          )}
          <Link href="/dashboard" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
            User Dashboard
          </Link>
          <Link href="/admin" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
            Admin Console
          </Link>
        </div>
      </div>
    </main>
  );
}
