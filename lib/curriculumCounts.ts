import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Module and lesson totals per course. Read from the public_curriculum view:
 * the lessons table itself is only readable by enrolled learners and staff.
 */
export async function getCurriculumCounts(supabase: SupabaseClient, courseIds: string[]) {
  const counts = new Map<string, { modules: number; lessons: number }>();
  if (courseIds.length === 0) return counts;
  const { data } = await supabase
    .from("public_curriculum").select("course_id, module_id, lesson_id").in("course_id", courseIds);

  const seen = new Map<string, Set<string>>();
  for (const row of (data as any[]) || []) {
    if (!seen.has(row.course_id)) seen.set(row.course_id, new Set());
    seen.get(row.course_id)!.add(row.module_id);
    const entry = counts.get(row.course_id) ?? { modules: 0, lessons: 0 };
    entry.modules = seen.get(row.course_id)!.size;
    if (row.lesson_id) entry.lessons += 1;
    counts.set(row.course_id, entry);
  }
  return counts;
}
