import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getActor } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

function getBaseUrl(request: NextRequest) {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  return !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getActor();
  if (actor?.role !== "admin") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const mode: "email" | "link" = body?.mode === "link" ? "link" : "email";

  const admin = await createAdminClient();
  const { data: patient, error: patientErr } = await admin
    .from("patients")
    .select("id, email, name, auth_user_id")
    .eq("id", id)
    .maybeSingle();

  if (patientErr || !patient?.email) {
    return NextResponse.json({ message: "Account not found." }, { status: 404 });
  }

  const baseUrl = getBaseUrl(request);
  const redirectTo = `${baseUrl}/auth/callback`;

  if (mode === "link") {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: patient.email,
      options: { redirectTo },
    });

    if (error || !data?.properties?.hashed_token) {
      return NextResponse.json(
        { message: error?.message || "Could not generate login link." },
        { status: 500 }
      );
    }

    const loginUrl = `${baseUrl}/auth/callback?token_hash=${encodeURIComponent(
      data.properties.hashed_token
    )}&type=magiclink`;

    return NextResponse.json({
      success: true,
      loginUrl,
      email: patient.email,
    });
  }

  // mode === "email": send a 1-click magic login email via Supabase Auth
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: patient.email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: redirectTo,
    },
  });

  if (error) {
    return NextResponse.json(
      { message: error.message || "Could not send login invitation email." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    emailSent: true,
    email: patient.email,
  });
}
