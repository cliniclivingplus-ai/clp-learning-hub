/**
 * Applies Kajabi's exact per-module drip-release schedules to Cholesterol,
 * Diabetes, and PCOS courses in Supabase.
 *
 * Prerequisite: Run supabase/migrations/024_module_drip_days.sql in Supabase SQL Editor first.
 *
 * Usage:
 *   node scripts/apply-kajabi-drip-schedules.mjs
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const eq = l.indexOf("="); if (eq < 1 || l.startsWith("#")) continue;
  let v = l.slice(eq + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  process.env[l.slice(0, eq).trim()] = v;
}

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const SCHEDULES = [
  { courseMatch: "%Cholesterol%", daysByOrder: [0, 0, 7, 14, 21] },
  { courseMatch: "%Diabetes%", daysByOrder: [0, 0, 7, 14, 21, 28, 35] },
  { courseMatch: "%PCOS%", daysByOrder: [0, 0, 5, 10, 15, 20, 25] },
];

for (const s of SCHEDULES) {
  const { data: course } = await sb.from("courses").select("id, title").ilike("title", s.courseMatch).single();
  const { data: mods, error } = await sb.from("modules")
    .select("id, title, order, drip_days")
    .eq("course_id", course.id)
    .order("order");
  if (error) {
    console.error("Failed reading modules (did you run 024_module_drip_days.sql yet?):", error.message);
    process.exit(1);
  }
  console.log(`\n=== ${course.title} ===`);
  for (let i = 0; i < mods.length; i++) {
    const targetDays = s.daysByOrder[i] ?? 0;
    const { error: uErr } = await sb.from("modules").update({ drip_days: targetDays }).eq("id", mods[i].id);
    if (uErr) throw new Error(uErr.message);
    console.log(`  [${i + 1}] ${mods[i].title} -> ${targetDays === 0 ? "Immediate (0d)" : `Drip Day ${targetDays}`}`);
  }
}

console.log("\nAll Kajabi drip schedules applied!");
