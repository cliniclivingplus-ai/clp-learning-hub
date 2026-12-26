import { createAdminClient, createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const rawNext = searchParams.get("next");
  const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;
  const errorDesc = searchParams.get("error_description");

  // Prefer the public host behind Vercel's proxy if present
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseUrl = !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  if (errorDesc) {
    return NextResponse.redirect(`${baseUrl}/login?error=${encodeURIComponent(errorDesc)}`);
  }

  const supabase = await createClient();
  let authUser: { id: string; email?: string; user_metadata?: Record<string, any> } | null = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) authUser = data.user;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error && data.user) authUser = data.user;
  }

  if (authUser) {
    const admin = await createAdminClient();
    let { data: patient } = await admin
      .from("patients")
      .select("id, role, name")
      .eq("auth_user_id", authUser.id)
      .maybeSingle();

    // Fallback: if the auth user exists but the DB trigger didn't create a patients row yet
    if (!patient && authUser.email) {
      const displayName =
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.name ||
        authUser.email.split("@")[0];

      const { data: created } = await admin
        .from("patients")
        .insert({
          auth_user_id: authUser.id,
          email: authUser.email,
          name: displayName,
          role: "patient",
          access_type: "single_course",
        })
        .select("id, role, name")
        .maybeSingle();

      patient = created;
    }

    if (type === "recovery" || safeNext === "/reset-password") {
      return NextResponse.redirect(`${baseUrl}/reset-password`);
    }
    if (safeNext) {
      return NextResponse.redirect(`${baseUrl}${safeNext}`);
    }
    if (patient?.role === "admin") {
      return NextResponse.redirect(`${baseUrl}/admin`);
    }
    if (patient?.role === "instructor") {
      return NextResponse.redirect(`${baseUrl}/instructor`);
    }
    return NextResponse.redirect(`${baseUrl}/my-learning`);
  }

  return NextResponse.redirect(`${baseUrl}/login?error=auth_failed`);
}
