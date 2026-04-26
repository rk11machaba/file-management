import Link from "next/link";
import InviteCompleteForm from "../../components/InviteCompleteForm";
import { getSupabaseServerClient } from "../../lib/supabase/server";

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; token?: string; type?: string }>;
}) {
  const params = await searchParams;
  const supabase = await getSupabaseServerClient();
  const tokenHash = params.token_hash ?? params.token;
  const inviteType = params.type === "recovery" ? "recovery" : "invite";

  let inviteError: string | null = null;

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: inviteType,
    });

    if (error) {
      inviteError = "The invite link is invalid or expired. Ask your admin to resend the invite.";
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-6 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Invite Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            {inviteError ?? "No active invite session found. Use the invite link sent by your administrator."}
          </p>
          <Link href="/auth" className="mt-4 inline-block rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700">
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, department, status")
    .eq("id", user.id)
    .single();

  if (profile?.status === "active") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-6 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Account Already Active</h1>
          <p className="mt-2 text-sm text-slate-600">Your account is already active. Continue to your dashboard.</p>
          <Link href="/dashboard" className="mt-4 inline-block rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white">
            Open Dashboard
          </Link>
        </div>
      </main>
    );
  }

  if (profile?.status === "suspended") {
    await supabase.auth.signOut();
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-6 py-10">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-red-700">Account Suspended</h1>
          <p className="mt-2 text-sm text-red-600">Your account is suspended. Contact your administrator.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-6 py-10">
      <InviteCompleteForm email={user.email ?? ""} fullName={profile?.full_name} department={profile?.department} />
    </main>
  );
}
