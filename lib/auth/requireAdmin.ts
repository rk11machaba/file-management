import { redirect } from "next/navigation";
import { requireUser } from "./requireUser";

export async function requireAdmin() {
  const context = await requireUser();

  if (context.profile?.role !== "admin") {
    redirect("/dashboard");
  }

  return context;
}
