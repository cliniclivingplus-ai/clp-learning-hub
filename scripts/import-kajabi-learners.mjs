/**
 * Imports all Kajabi contacts and their exact per-course enrollments from the
 * exported Kajabi Product Progress CSVs into Supabase.
 *
 * Safe to re-run (idempotent): skips existing users, passes, and enrollments.
 * Preserves each learner's original Kajabi Start Date as `enrolled_at` so
 * drip-release schedules stay aligned with their Kajabi progress.
 *
 * Usage:
 *   node scripts/import-kajabi-learners.mjs          # dry run
 *   node scripts/import-kajabi-learners.mjs --apply  # write to Supabase
 */
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const eq = l.indexOf("="); if (eq < 1 || l.startsWith("#")) continue;
  let v = l.slice(eq + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  process.env[l.slice(0, eq).trim()] = v;
}

const APPLY = process.argv.includes("--apply");
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const CSV_DIR = "d:/educational_app/kajabi_backup/contacts";
const COURSE_FILES = [
  { file: "01_doctors_training_progress.csv", match: "%Doctor%" },
  { file: "02_plant_based_nutrition_progress.csv", match: "%Plant-Based%" },
  { file: "03_cholesterol_progress.csv", match: "%Cholesterol%" },
  { file: "04_diabetes_progress.csv", match: "%Diabetes%" },
  { file: "05_pcos_progress.csv", match: "%PCOS%" },
];

// Simple RFC-4180 CSV line parser
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map(s => s.trim());
  return lines.slice(1).filter(Boolean).map(line => {
    const cols = [];
    let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === "," && !inQ) { cols.push(cur.trim()); cur = ""; continue; }
      cur += ch;
    }
    cols.push(cur.trim());
    const row = {};
    headers.forEach((h, idx) => { row[h] = cols[idx] ?? ""; });
    return row;
  });
}

// Resolve courses and collect learner -> enrollments map
const learners = new Map(); // email -> { name, enrollments: [{ courseId, courseTitle, progress, startDate }] }

for (const cf of COURSE_FILES) {
  const { data: course, error } = await sb.from("courses").select("id, title").ilike("title", cf.match).single();
  if (error || !course) throw new Error(`Course not found for ${cf.match}`);
  const rows = parseCsv(readFileSync(`${CSV_DIR}/${cf.file}`, "utf8"));
  for (const r of rows) {
    const email = (r.Email || "").toLowerCase().trim();
    if (!email) continue;
    if (!learners.has(email)) learners.set(email, { name: r.Name || email.split("@")[0], enrollments: [] });
    const entry = learners.get(email);
    if (r.Name && entry.name.includes("@")) entry.name = r.Name;
    entry.enrollments.push({
      courseId: course.id,
      courseTitle: course.title,
      progress: Number(r["Product Progress"] || 0),
      startDate: r["Start Date"] || null,
    });
  }
}

// Also ensure rosanghvi@gmail.com (subscribed owner contact with 0 product rows) is included
if (!learners.has("rosanghvi@gmail.com")) {
  learners.set("rosanghvi@gmail.com", { name: "Roshni Sanghvi", enrollments: [] });
}

console.log(`Loaded ${learners.size} unique Kajabi contacts across 5 courses.\n`);

const { data: existingPatients } = await sb.from("patients").select("id, email, name, access_type");
const patientByEmail = new Map((existingPatients || []).map(p => [(p.email || "").toLowerCase(), p]));

let createdUsers = 0, existingUsers = 0, createdPasses = 0, createdEnrollments = 0;

for (const [email, info] of learners.entries()) {
  let patient = patientByEmail.get(email);
  const accessType = info.enrollments.length > 1 ? "selected_courses" : "single_course";

  if (!patient) {
    console.log(`+ user: ${info.name} <${email}> (${accessType}, ${info.enrollments.length} courses)`);
    createdUsers++;
    if (APPLY) {
      const tempPassword = randomBytes(16).toString("base64url");
      const { data: authData, error: authErr } = await sb.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: info.name },
      });
      if (authErr) {
        console.error(`  ! auth error for ${email}: ${authErr.message}`);
        continue;
      }
      const { data: prof, error: pErr } = await sb.from("patients")
        .update({ name: info.name, role: "patient", access_type: accessType })
        .eq("auth_user_id", authData.user.id)
        .select("id, email, name, access_type")
        .single();
      if (pErr) {
        console.error(`  ! profile error for ${email}: ${pErr.message}`);
        continue;
      }
      patient = prof;
      patientByEmail.set(email, patient);
    }
  } else {
    existingUsers++;
    console.log(`= user exists: ${patient.name} <${email}>`);
  }

  if (!APPLY || !patient) {
    createdPasses += info.enrollments.length;
    createdEnrollments += info.enrollments.length;
    continue;
  }

  for (const enr of info.enrollments) {
    // 1. Grant course pass (idempotent)
    const { data: existingPass } = await sb.from("patient_course_access")
      .select("id").eq("patient_id", patient.id).eq("course_id", enr.courseId).maybeSingle();
    if (!existingPass) {
      const { error: passErr } = await sb.from("patient_course_access").insert({
        patient_id: patient.id,
        course_id: enr.courseId,
      });
      if (!passErr) createdPasses++;
    }

    // 2. Create enrollment if not already active/completed
    const { data: existingEnr } = await sb.from("enrollments")
      .select("id").eq("patient_id", patient.id).eq("course_id", enr.courseId)
      .in("status", ["active", "completed"]).limit(1).maybeSingle();
    if (!existingEnr) {
      const status = enr.progress >= 100 ? "completed" : "active";
      const enrolledAt = enr.startDate ? new Date(`${enr.startDate}T00:00:00Z`).toISOString() : new Date().toISOString();
      const { error: enrErr } = await sb.from("enrollments").insert({
        patient_id: patient.id,
        course_id: enr.courseId,
        status,
        enrolled_at: enrolledAt,
      });
      if (enrErr) console.error(`  ! enrollment error (${email} -> ${enr.courseTitle}): ${enrErr.message}`);
      else createdEnrollments++;
    }
  }
}

console.log(`\n${APPLY ? "APPLIED" : "DRY RUN"}:`);
console.log(`  Users created: ${createdUsers} (already existed: ${existingUsers})`);
console.log(`  Course passes granted: ${createdPasses}`);
console.log(`  Enrollments created: ${createdEnrollments}`);
if (!APPLY) console.log("\nRe-run with --apply to write.");
