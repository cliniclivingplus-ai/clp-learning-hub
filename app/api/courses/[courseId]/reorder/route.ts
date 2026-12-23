import { createAdminClient } from "@/lib/supabase/server";
import { getActor, canManageCourse } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const { courseId } = await params;
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!(await canManageCourse(actor, courseId))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const type = body.type;
  const orderedIds: unknown = body.orderedIds;

  if (!Array.isArray(orderedIds) || orderedIds.length === 0 || !orderedIds.every((id) => typeof id === "string")) {
    return NextResponse.json({ message: "orderedIds must be a non-empty array of ids" }, { status: 400 });
  }

  const admin = await createAdminClient();

  if (type === "modules") {
    await Promise.all(
      orderedIds.map((id, idx) =>
        admin.from("modules").update({ order: idx + 1 }).eq("id", id).eq("course_id", courseId)
      )
    );
    return NextResponse.json({ success: true });
  }

  if (type === "lessons") {
    const moduleId = body.moduleId;
    if (typeof moduleId !== "string" || !moduleId) {
      return NextResponse.json({ message: "moduleId is required for reordering lessons" }, { status: 400 });
    }
    // Verify the module belongs to this course before updating its lessons
    const { data: mod } = await admin
      .from("modules")
      .select("id")
      .eq("id", moduleId)
      .eq("course_id", courseId)
      .maybeSingle();
    if (!mod) return NextResponse.json({ message: "Module not found" }, { status: 404 });

    await Promise.all(
      orderedIds.map((id, idx) =>
        admin.from("lessons").update({ order: idx + 1 }).eq("id", id).eq("module_id", moduleId)
      )
    );
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ message: "type must be 'modules' or 'lessons'" }, { status: 400 });
}
