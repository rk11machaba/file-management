import { redirect } from "next/navigation";
import AuthForm from "../../components/AuthForm";
import { getSupabaseServerClient } from "../../lib/supabase/server";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const supabase = await getSupabaseServerClient();
  const params = await searchParams;
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("status, role")
      .eq("id", user.id)
      .single();

    if (profile?.status === "invited") {
      redirect("/invite");
    }

    if (profile?.status === "suspended") {
      await supabase.auth.signOut();
    } else {
      if (profile?.role === "admin") {
        redirect("/admin");
      }
      redirect("/dashboard");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-6 py-10">
      <div className="w-full">
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">WorkDocs Login</h1>
        <p className="mb-6 text-sm text-slate-600">Sign in with your company account credentials.</p>
        <AuthForm notice={params.message} />
      </div>
    </main>
  );
}
