import { createAdminClient } from "@/lib/supabase/server";
import { getActor, canManageCourse } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ moduleId: string }> }
) {
  const { moduleId } = await params;
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const admin = await createAdminClient();
  const { data: mod } = await admin
    .from("modules")
    .select("id, course_id")
    .eq("id", moduleId)
    .maybeSingle();

  if (!mod) return NextResponse.json({ message: "Module not found" }, { status: 404 });
  if (!(await canManageCourse(actor, mod.course_id))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const updates: Record<string, any> = {};

  if (typeof body.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (body.drip_days !== undefined) {
    const parsed = Number(body.drip_days);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 3650) {
      return NextResponse.json(
        { message: "drip_days must be a whole number between 0 and 3650." },
        { status: 400 }
      );
    }
    updates.drip_days = parsed;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ message: "No valid fields to update." }, { status: 400 });
  }

  const { data, error } = await admin
    .from("modules")
    .update(updates)
    .eq("id", moduleId)
    .select("id, title, order, drip_days")
    .single();

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ module: data });
}
