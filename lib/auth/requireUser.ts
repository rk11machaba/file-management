import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "../supabase/server";

export async function requireUser() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, status, department")
    .eq("id", user.id)
    .single();

  if (profile?.status === "suspended") {
    await supabase.auth.signOut();
    redirect("/auth?message=Your%20account%20is%20suspended.%20Contact%20your%20administrator.");
  }

  return {
    supabase,
    user,
    profile,
  };
}
