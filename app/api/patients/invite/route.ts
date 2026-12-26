import { createAdminClient } from "@/lib/supabase/server";
import { getActor } from "@/lib/auth";
import { isValidEmail } from "@/lib/validateEmail";
import { NextResponse, type NextRequest } from "next/server";

const CREATABLE_ROLES = ["patient", "instructor"];

function getBaseUrl(request: NextRequest) {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  return !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;
}

export async function POST(request: NextRequest) {
  const actor = await getActor();
  if (actor?.role !== "admin") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { name, email, access_type, role } = await request.json();

  if (!name?.trim() || !email?.trim()) {
    return NextResponse.json({ message: "Name and email are required." }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ message: "That doesn't look like a valid email address." }, { status: 400 });
  }

  const newRole = role ?? "patient";
  if (!CREATABLE_ROLES.includes(newRole)) {
    return NextResponse.json({ message: "Role must be patient or instructor." }, { status: 400 });
  }

  const admin = await createAdminClient();
  const baseUrl = getBaseUrl(request);

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    email.trim().toLowerCase(),
    {
      data: { full_name: name.trim() },
      redirectTo: `${baseUrl}/login`,
    }
  );

  if (inviteError) {
    if (inviteError.message.toLowerCase().includes("already been registered")) {
      return NextResponse.json(
        { message: "An account with this email already exists. Open them in Manage to send a login link instead." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: inviteError.message }, { status: 500 });
  }

  const userId = invited.user.id;

  // The DB trigger creates the patients row on signup; update it with admin-chosen fields.
  let { data: profile } = await admin
    .from("patients")
    .update({
      name: name.trim(),
      role: newRole,
      access_type: access_type || "single_course",
    })
    .eq("auth_user_id", userId)
    .select("id")
    .maybeSingle();

  // Fallback in case the trigger didn't run synchronously
  if (!profile) {
    const { data: inserted, error: insertError } = await admin
      .from("patients")
      .insert({
        auth_user_id: userId,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        role: newRole,
        access_type: access_type || "single_course",
      })
      .select("id")
      .single();

    if (insertError) {
      return NextResponse.json({ message: insertError.message }, { status: 500 });
    }
    profile = inserted;
  }

  return NextResponse.json(
    {
      success: true,
      userId,
      patientId: profile.id,
      role: newRole,
      emailSent: true,
    },
    { status: 201 }
  );
}
