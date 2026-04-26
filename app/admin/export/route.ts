import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type SourceFilter = "gps" | "ip" | "unknown";
type PeriodFilter = "all" | "today" | "7d" | "30d";

type ExportUploadRow = {
  id: string;
  title: string;
  original_filename: string;
  created_at: string;
  profiles: { email: string | null; full_name: string | null }[] | { email: string | null; full_name: string | null } | null;
  upload_locations:
    | {
        location_source: SourceFilter;
        confidence: "high" | "medium" | "low";
        city: string | null;
        region: string | null;
        country: string | null;
        ip_address?: string | null;
        isp: string | null;
      }[]
    | {
        location_source: SourceFilter;
        confidence: "high" | "medium" | "low";
        city: string | null;
        region: string | null;
        country: string | null;
        ip_address?: string | null;
        isp: string | null;
      }
    | null;
};

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return { url, anonKey };
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const q = (requestUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const source = requestUrl.searchParams.get("source") as SourceFilter | null;
  const periodRaw = requestUrl.searchParams.get("period") as PeriodFilter | null;
  const period: PeriodFilter = periodRaw && ["all", "today", "7d", "30d"].includes(periodRaw) ? periodRaw : "all";

  const { url, anonKey } = getSupabaseEnv();
  const response = new NextResponse();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/auth?message=Please%20login", requestUrl.origin));
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", requestUrl.origin));
  }

  const { data: uploads, error } = await supabase
    .from("uploads")
    .select(
      "id, title, original_filename, created_at, profiles(email, full_name), upload_locations(location_source, confidence, city, region, country, ip_address, isp)",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return new NextResponse(`Failed to load uploads: ${error.message}`, { status: 500 });
  }

  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const cutoffByPeriod: Record<PeriodFilter, Date | null> = {
    all: null,
    today: dayStart,
    "7d": new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    "30d": new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
  };
  const cutoff = cutoffByPeriod[period];

  const filtered = ((uploads ?? []) as ExportUploadRow[]).filter((item) => {
    const uploader = Array.isArray(item.profiles) ? item.profiles[0] ?? null : item.profiles;
    const location = Array.isArray(item.upload_locations) ? item.upload_locations[0] ?? null : item.upload_locations;

    if (cutoff && new Date(item.created_at) < cutoff) {
      return false;
    }

    if (source && location?.location_source !== source) {
      return false;
    }

    if (!q) {
      return true;
    }

    const haystack = [item.title, item.original_filename, uploader?.email ?? "", uploader?.full_name ?? "", JSON.stringify(location ?? {})]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });

  const header = [
    "upload_id",
    "title",
    "filename",
    "created_at",
    "uploader_email",
    "uploader_name",
    "location_source",
    "confidence",
    "city",
    "region",
    "country",
    "ip_address",
    "isp",
  ];

  const rows = filtered.map((item) => {
    const uploader = Array.isArray(item.profiles) ? item.profiles[0] ?? null : item.profiles;
    const location = Array.isArray(item.upload_locations) ? item.upload_locations[0] ?? null : item.upload_locations;

    return [
      item.id,
      item.title,
      item.original_filename,
      item.created_at,
      uploader?.email ?? "",
      uploader?.full_name ?? "",
      location?.location_source ?? "unknown",
      location?.confidence ?? "low",
      location?.city ?? "",
      location?.region ?? "",
      location?.country ?? "",
      location?.ip_address ?? "",
      location?.isp ?? "",
    ].map((cell) => csvEscape(String(cell)));
  });

  const csv = [header.join(","), ...rows.map((row) => row.join(","))].join("\n");
  const filename = `workdocs_admin_export_${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename=\"${filename}\"`,
      "Cache-Control": "no-store",
    },
  });
}
