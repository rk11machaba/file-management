import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return { url, anonKey };
}

function safeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash") ?? requestUrl.searchParams.get("token");
  const type = requestUrl.searchParams.get("type");
  const nextPath = safeNextPath(requestUrl.searchParams.get("next"));

  const { url, anonKey } = getSupabaseEnv();
  const response = NextResponse.redirect(new URL(nextPath, requestUrl.origin));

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

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL("/auth?message=Invite%20link%20is%20invalid%20or%20expired", requestUrl.origin));
    }
    return response;
  }

  if (tokenHash && type) {
    const normalizedType = type === "recovery" ? "recovery" : "invite";
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: normalizedType,
    });

    if (error) {
      return NextResponse.redirect(new URL("/auth?message=Invite%20link%20is%20invalid%20or%20expired", requestUrl.origin));
    }

    return response;
  }

  if (tokenHash) {
    const normalizedType = type === "recovery" ? "recovery" : "invite";
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: normalizedType,
    });

    if (!error) {
      return response;
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    return response;
  }

  return NextResponse.redirect(new URL("/auth?message=Invite%20link%20is%20invalid%20or%20expired", requestUrl.origin));
}
