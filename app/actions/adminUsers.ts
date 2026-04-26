"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../lib/auth/requireAdmin";
import { requireUser } from "../../lib/auth/requireUser";
import { getSupabaseAdminClient } from "../../lib/supabase/admin";

export type AdminUsersActionState = {
  error: string | null;
  success: string | null;
};

function getInviteRedirectUrl() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/auth/confirm?next=/invite`;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function insertAdminAuditLog(payload: {
  actorId: string;
  action: string;
  targetUserId?: string | null;
  details?: Record<string, unknown>;
}) {
  const adminClient = getSupabaseAdminClient();
  const requestHeaders = await headers();
  const ipFromHeaders =
    requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip") ?? requestHeaders.get("cf-connecting-ip");

  await adminClient.from("audit_logs").insert({
    actor_id: payload.actorId,
    action: payload.action,
    upload_id: null,
    ip_address: ipFromHeaders,
    details: {
      target_user_id: payload.targetUserId ?? null,
      ...(payload.details ?? {}),
    },
  });
}

export async function createEmployeeInvite(
  _prevState: AdminUsersActionState,
  formData: FormData,
): Promise<AdminUsersActionState> {
  const { user: adminUser } = await requireAdmin();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim() || null;

  if (!email || !fullName) {
    return { error: "Email and full name are required.", success: null };
  }

  if (!isValidEmail(email)) {
    return { error: "Please provide a valid email address.", success: null };
  }

  if (fullName.length < 2 || fullName.length > 120) {
    return { error: "Full name must be between 2 and 120 characters.", success: null };
  }

  let adminClient;
  try {
    adminClient = getSupabaseAdminClient();
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Missing service role key.", success: null };
  }

  const tempPassword = `${randomUUID()}Aa1!`;
  const { data: createdUserData, error: createUserError } = await adminClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: false,
    user_metadata: {
      full_name: fullName,
      department,
    },
  });

  if (createUserError) {
    return { error: `Failed to create user: ${createUserError.message}`, success: null };
  }

  const invitedUser = createdUserData.user;
  if (!invitedUser) {
    return { error: "User was not created.", success: null };
  }

  const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo: getInviteRedirectUrl(),
    data: {
      full_name: fullName,
      department,
    },
  });

  if (inviteError) {
    return { error: `Invite email failed: ${inviteError.message}`, success: null };
  }

  const { error: profileError } = await adminClient.from("profiles").upsert({
    id: invitedUser.id,
    email,
    full_name: fullName,
    department,
    status: "invited",
    invited_at: new Date().toISOString(),
    activated_at: null,
    created_by: adminUser.id,
  });

  if (profileError) {
    return { error: `Failed to create profile row: ${profileError.message}`, success: null };
  }

  await insertAdminAuditLog({
    actorId: adminUser.id,
    action: "admin_invite_created",
    targetUserId: invitedUser.id,
    details: { email, full_name: fullName, department },
  });

  revalidatePath("/admin/users");
  return { error: null, success: `Invite sent to ${email}.` };
}

export async function resendInviteAction(formData: FormData) {
  const { user: adminUser } = await requireAdmin();

  const userId = String(formData.get("user_id") ?? "").trim();
  if (!userId) {
    redirect("/admin/users?message=Missing%20user%20id");
  }

  const adminClient = getSupabaseAdminClient();

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("id, email, full_name, department, status, invited_at")
    .eq("id", userId)
    .single();

  if (profileError || !profile?.email) {
    redirect("/admin/users?message=User%20profile%20not%20found");
  }

  if (profile.status === "suspended") {
    redirect("/admin/users?message=Cannot%20resend%20invite%20for%20suspended%20user");
  }

  if (profile.invited_at) {
    const lastInviteAt = new Date(profile.invited_at).getTime();
    const secondsSinceLast = Math.floor((Date.now() - lastInviteAt) / 1000);
    if (secondsSinceLast < 60) {
      redirect(`/admin/users?message=${encodeURIComponent("Please wait at least 60 seconds before resending invite")}`);
    }
  }

  const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(profile.email, {
    redirectTo: getInviteRedirectUrl(),
    data: {
      full_name: profile.full_name,
      department: profile.department,
    },
  });

  if (inviteError) {
    redirect(`/admin/users?message=${encodeURIComponent(`Invite resend failed: ${inviteError.message}`)}`);
  }

  await adminClient
    .from("profiles")
    .update({ status: "invited", invited_at: new Date().toISOString(), activated_at: null })
    .eq("id", userId);

  await insertAdminAuditLog({
    actorId: adminUser.id,
    action: "admin_invite_resent",
    targetUserId: userId,
    details: { email: profile.email },
  });

  revalidatePath("/admin/users");
  redirect("/admin/users?message=Invite%20resent%20successfully");
}

export async function setUserStatusAction(formData: FormData) {
  const { user: adminUser } = await requireAdmin();

  const userId = String(formData.get("user_id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!userId || !["invited", "active", "suspended"].includes(status)) {
    redirect("/admin/users?message=Invalid%20status%20request");
  }

  const adminClient = getSupabaseAdminClient();

  const updatePayload: {
    status: "invited" | "active" | "suspended";
    activated_at?: string | null;
  } = {
    status: status as "invited" | "active" | "suspended",
  };

  if (status === "active") {
    updatePayload.activated_at = new Date().toISOString();
  }

  if (status === "suspended") {
    updatePayload.activated_at = null;
  }

  await adminClient.from("profiles").update(updatePayload).eq("id", userId);

  await insertAdminAuditLog({
    actorId: adminUser.id,
    action: "admin_user_status_changed",
    targetUserId: userId,
    details: { status },
  });

  revalidatePath("/admin/users");
  redirect("/admin/users?message=User%20status%20updated");
}

export async function completeInviteAction(
  _prevState: AdminUsersActionState,
  formData: FormData,
): Promise<AdminUsersActionState> {
  const { user, profile, supabase } = await requireUser();

  if (profile?.status === "suspended") {
    await supabase.auth.signOut();
    return { error: "Your account is suspended. Contact your administrator.", success: null };
  }

  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim() || null;

  if (!password || password.length < 8 || !fullName) {
    return { error: "Full name and a password of at least 8 characters are required.", success: null };
  }

  if (profile?.status !== "invited") {
    return { error: "Invite setup is only available for invited accounts.", success: null };
  }

  const { error: updateUserError } = await supabase.auth.updateUser({
    password,
    data: {
      full_name: fullName,
      department,
    },
  });

  if (updateUserError) {
    return { error: updateUserError.message, success: null };
  }

  const adminClient = getSupabaseAdminClient();
  const { error: updateProfileError } = await adminClient
    .from("profiles")
    .update({
      full_name: fullName,
      department,
      status: "active",
      activated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (updateProfileError) {
    return { error: updateProfileError.message, success: null };
  }

  await insertAdminAuditLog({
    actorId: user.id,
    action: "invite_completed",
    targetUserId: user.id,
    details: { full_name: fullName, department },
  });

  revalidatePath("/dashboard");
  redirect("/dashboard");
}
