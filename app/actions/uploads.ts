"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth/requireUser";
import { getSupabaseAdminClient } from "../../lib/supabase/admin";
import { reverseGeocode } from "../../lib/location/reverseGeocode";
import { ipGeolocate } from "../../lib/location/ipGeolocate";

type UploadActionState = {
  error: string | null;
  success: string | null;
};

async function insertAuditLog(payload: {
  actorId: string;
  action: string;
  uploadId?: string;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  let adminClient = null;
  try {
    adminClient = getSupabaseAdminClient();
  } catch {
    adminClient = null;
  }

  if (adminClient) {
    await adminClient.from("audit_logs").insert({
      actor_id: payload.actorId,
      action: payload.action,
      upload_id: payload.uploadId ?? null,
      ip_address: payload.ipAddress ?? null,
      details: payload.details ?? null,
    });
    return;
  }

  const { supabase } = await requireUser();
  await supabase.from("audit_logs").insert({
    actor_id: payload.actorId,
    action: payload.action,
    upload_id: payload.uploadId ?? null,
    ip_address: payload.ipAddress ?? null,
    details: payload.details ?? null,
  });
}

function normalizeTags(raw: string): string[] | null {
  const tags = raw
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  return tags.length > 0 ? tags : null;
}

export async function createUploadAction(
  _prevState: UploadActionState,
  formData: FormData,
): Promise<UploadActionState> {
  try {
    const { user, supabase, profile } = await requireUser();

    if (profile?.status !== "active") {
      return { error: "Your account is not active yet. Complete your invite first.", success: null };
    }

    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim() || null;
    const category = String(formData.get("category") ?? "").trim() || null;
    const tags = normalizeTags(String(formData.get("tags") ?? ""));
    const file = formData.get("file");

    if (!title) {
      return { error: "Title is required.", success: null };
    }

    if (!(file instanceof File)) {
      return { error: "Please select a file to upload.", success: null };
    }

    const uploadId = randomUUID();
    const fileName = file.name.replace(/[\\/]/g, "_");
    const storagePath = `${user.id}/${uploadId}/${fileName}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const checksumSha256 = createHash("sha256").update(bytes).digest("hex");

    const { error: storageError } = await supabase.storage.from("workdocs").upload(storagePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

    if (storageError) {
      return { error: `Storage upload failed: ${storageError.message}`, success: null };
    }

    const { error: uploadError } = await supabase.from("uploads").insert({
      id: uploadId,
      uploader_id: user.id,
      title,
      description,
      category,
      tags,
      original_filename: fileName,
      storage_path: storagePath,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      checksum_sha256: checksumSha256,
    });

    if (uploadError) {
      await supabase.storage.from("workdocs").remove([storagePath]);
      return { error: `Database insert failed: ${uploadError.message}`, success: null };
    }

    const latitudeValue = String(formData.get("lat") ?? "").trim();
    const longitudeValue = String(formData.get("lng") ?? "").trim();
    const accuracyValue = String(formData.get("accuracy_meters") ?? "").trim();

    const lat = latitudeValue ? Number(latitudeValue) : null;
    const lng = longitudeValue ? Number(longitudeValue) : null;
    const accuracy = accuracyValue ? Number(accuracyValue) : null;

    const requestHeaders = await headers();
    const ipFromHeaders =
      requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip") ?? requestHeaders.get("cf-connecting-ip");

    let locationSource: "gps" | "ip" | "unknown" = "unknown";
    let confidence: "high" | "medium" | "low" = "low";

    let addressLine: string | null = null;
    let suburb: string | null = null;
    let city: string | null = null;
    let region: string | null = null;
    let country: string | null = null;
    let postalCode: string | null = null;

    let ipAddress: string | null = null;
    let isp: string | null = null;
    let ipCity: string | null = null;
    let ipRegion: string | null = null;
    let ipCountry: string | null = null;

    if (lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      locationSource = "gps";
      confidence = "high";

      try {
        const reverse = await reverseGeocode(lat, lng);
        if (reverse) {
          addressLine = reverse.addressLine;
          suburb = reverse.suburb;
          city = reverse.city;
          region = reverse.region;
          country = reverse.country;
          postalCode = reverse.postalCode;
        }
      } catch {
        // keep GPS coordinates even if reverse geocoding fails
      }
    } else {
      try {
        const ipGeo = await ipGeolocate(ipFromHeaders);
        if (ipGeo) {
          locationSource = "ip";
          confidence = "medium";
          ipAddress = ipGeo.ip;
          isp = ipGeo.isp;
          ipCity = ipGeo.city;
          ipRegion = ipGeo.region;
          ipCountry = ipGeo.country;
          city = ipGeo.city;
          region = ipGeo.region;
          country = ipGeo.country;
        }
      } catch {
        // keep unknown fallback
      }
    }

    await supabase.from("upload_locations").insert({
      upload_id: uploadId,
      location_source: locationSource,
      confidence,
      lat,
      lng,
      accuracy_meters: accuracy,
      address_line: addressLine,
      suburb,
      city,
      region,
      country,
      postal_code: postalCode,
      ip_address: ipAddress,
      isp,
      ip_city: ipCity,
      ip_region: ipRegion,
      ip_country: ipCountry,
    });

    await insertAuditLog({
      actorId: user.id,
      action: "upload_created",
      uploadId,
      ipAddress: ipFromHeaders,
      details: {
        title,
        storage_path: storagePath,
        location_source: locationSource,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin");

    return { error: null, success: "File uploaded successfully." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected upload error.";
    return { error: message, success: null };
  }
}

export async function downloadUploadAction(formData: FormData) {
  const uploadId = String(formData.get("upload_id") ?? "").trim();

  if (!uploadId) {
    throw new Error("Missing upload_id");
  }

  const { user, profile, supabase } = await requireUser();

  const { data: upload, error } = await supabase
    .from("uploads")
    .select("id, uploader_id, storage_path, title")
    .eq("id", uploadId)
    .single();

  if (error || !upload) {
    throw new Error("Upload not found or not accessible.");
  }

  const isAdmin = profile?.role === "admin";
  if (!isAdmin && upload.uploader_id !== user.id) {
    throw new Error("Access denied.");
  }

  const { data: signed, error: signedError } = await supabase.storage
    .from("workdocs")
    .createSignedUrl(upload.storage_path, 60);

  if (signedError || !signed?.signedUrl) {
    throw new Error("Failed to generate download URL.");
  }

  if (isAdmin) {
    const requestHeaders = await headers();
    const ipFromHeaders =
      requestHeaders.get("x-forwarded-for") ?? requestHeaders.get("x-real-ip") ?? requestHeaders.get("cf-connecting-ip");

    await insertAuditLog({
      actorId: user.id,
      action: "file_downloaded",
      uploadId,
      ipAddress: ipFromHeaders,
      details: {
        title: upload.title,
      },
    });
  }

  redirect(signed.signedUrl);
}
