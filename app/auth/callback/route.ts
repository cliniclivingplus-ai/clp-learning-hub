import { createAdminClient, createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const errorDesc = searchParams.get("error_description");

  // Prefer the public host behind Vercel's proxy if present
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseUrl = !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  if (errorDesc) {
    return NextResponse.redirect(`${baseUrl}/login?error=${encodeURIComponent(errorDesc)}`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const admin = await createAdminClient();
      let { data: patient } = await admin
        .from("patients")
        .select("id, role, name")
        .eq("auth_user_id", data.user.id)
        .maybeSingle();

      // Fallback: if the auth user exists but the DB trigger didn't create a patients row yet
      if (!patient && data.user.email) {
        const displayName =
          data.user.user_metadata?.full_name ||
          data.user.user_metadata?.name ||
          data.user.email.split("@")[0];

        const { data: created } = await admin
          .from("patients")
          .insert({
            auth_user_id: data.user.id,
            email: data.user.email,
            name: displayName,
            role: "patient",
            access_type: "single_course",
          })
          .select("id, role, name")
          .maybeSingle();

        patient = created;
      }

      if (patient?.role === "admin") {
        return NextResponse.redirect(`${baseUrl}/admin`);
      }
      if (patient?.role === "instructor") {
        return NextResponse.redirect(`${baseUrl}/instructor`);
      }
      return NextResponse.redirect(`${baseUrl}/my-learning`);
    }
  }

  return NextResponse.redirect(`${baseUrl}/login?error=auth_failed`);
}
