/**
 * Streams lesson videos directly from private Google Drive -> Bunny Stream
 * (organized into 1 Bunny Collection per course) and writes `bunny_video_id`
 * back to Supabase while keeping `drive_file_id` as a backup.
 *
 * Safe to re-run (idempotent): only processes lessons where
 * `drive_file_id IS NOT NULL` and `bunny_video_id IS NULL`.
 *
 * Usage:
 *   node --dns-result-order=ipv4first scripts/migrate-drive-to-bunny.mjs --course="Doctor"
 *   node --dns-result-order=ipv4first scripts/migrate-drive-to-bunny.mjs
 */
import { readFileSync } from "node:fs";
import { createSign } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const eq = l.indexOf("=");
  if (eq < 1 || l.startsWith("#")) continue;
  let v = l.slice(eq + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  if (!(l.slice(0, eq).trim() in process.env)) process.env[l.slice(0, eq).trim()] = v;
}

const LIBRARY_ID = (process.env.BUNNY_STREAM_LIBRARY_ID || "").trim();
const BUNNY_KEY = (process.env.BUNNY_STREAM_API_KEY || "").trim();
if (!LIBRARY_ID || !BUNNY_KEY) {
  console.error("Missing BUNNY_STREAM_LIBRARY_ID or BUNNY_STREAM_API_KEY in .env.local");
  process.exit(1);
}

const courseFilterArg = process.argv.find((a) => a.startsWith("--course="));
const COURSE_FILTER = courseFilterArg ? courseFilterArg.slice("--course=".length).toLowerCase() : "";
const limitArg = process.argv.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? parseInt(limitArg.slice("--limit=".length), 10) : Infinity;

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// ---- Google Drive Auth ----
let cachedDriveTok = null;
async function getDriveToken() {
  if (cachedDriveTok && cachedDriveTok.exp > Date.now() + 120_000) return cachedDriveTok.tok;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.split(String.raw`\n`).join("\n");
  const b64 = (i) => Buffer.from(i).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const url = "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: email, scope: "https://www.googleapis.com/auth/drive.readonly", aud: url, iat: now, exp: now + 3600 }));
  const s = createSign("RSA-SHA256");
  s.update(`${h}.${c}`);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${h}.${c}.${b64(s.sign(key))}` }),
  });
  if (!res.ok) throw new Error(`Drive token error ${res.status}: ${await res.text()}`);
  const d = await res.json();
  cachedDriveTok = { tok: d.access_token, exp: Date.now() + d.expires_in * 1000 };
  return d.access_token;
}

// ---- Bunny Stream Helpers ----
const collectionCache = new Map();
async function getOrCreateCollection(courseTitle) {
  if (collectionCache.has(courseTitle)) return collectionCache.get(courseTitle);
  const listRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/collections?page=1&itemsPerPage=100`,
    { headers: { AccessKey: BUNNY_KEY, Accept: "application/json" } }
  );
  if (listRes.ok) {
    const d = await listRes.json();
    for (const col of d.items || []) {
      collectionCache.set(col.name, col.guid);
    }
    if (collectionCache.has(courseTitle)) return collectionCache.get(courseTitle);
  }
  const createRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/collections`,
    {
      method: "POST",
      headers: { AccessKey: BUNNY_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ name: courseTitle }),
    }
  );
  if (!createRes.ok) throw new Error(`Create collection failed: ${createRes.status} ${await createRes.text()}`);
  const created = await createRes.json();
  collectionCache.set(courseTitle, created.guid);
  return created.guid;
}

async function createBunnyVideo(title, collectionId) {
  const res = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/videos`,
    {
      method: "POST",
      headers: { AccessKey: BUNNY_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ title, collectionId }),
    }
  );
  if (!res.ok) throw new Error(`Create video failed: ${res.status} ${await res.text()}`);
  return (await res.json()).guid;
}

async function deleteBunnyVideo(videoId) {
  await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/videos/${encodeURIComponent(videoId)}`,
    { method: "DELETE", headers: { AccessKey: BUNNY_KEY } }
  ).catch(() => {});
}

async function streamDriveToBunny(driveFileId, bunnyVideoId) {
  const tok = await getDriveToken();
  const driveRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${tok}` } }
  );
  if (!driveRes.ok || !driveRes.body) {
    throw new Error(`Drive download failed (${driveRes.status}) for ${driveFileId}`);
  }
  const contentLength = driveRes.headers.get("content-length");
  const headers = {
    AccessKey: BUNNY_KEY,
    "Content-Type": "application/octet-stream",
  };
  if (contentLength) headers["Content-Length"] = contentLength;

  const uploadRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/videos/${encodeURIComponent(bunnyVideoId)}`,
    {
      method: "PUT",
      headers,
      body: driveRes.body,
      duplex: "half",
    }
  );
  if (!uploadRes.ok) {
    throw new Error(`Bunny upload failed (${uploadRes.status}): ${await uploadRes.text()}`);
  }
  return Number(contentLength || 0);
}

// ---- Fetch target lessons ----
const { data: courses, error: cErr } = await sb.from("courses").select("id, title").order("created_at");
if (cErr) throw new Error(cErr.message);

const { data: modules, error: mErr } = await sb.from("modules").select("id, course_id, title, order").order("order");
if (mErr) throw new Error(mErr.message);

const { data: lessons, error: lErr } = await sb
  .from("lessons")
  .select("id, module_id, title, order, drive_file_id, bunny_video_id")
  .not("drive_file_id", "is", null)
  .is("bunny_video_id", null)
  .order("order");
if (lErr) throw new Error(`Lesson query failed (did you run 026_bunny_stream.sql?): ${lErr.message}`);

const courseById = new Map(courses.map((c) => [c.id, c]));
const modById = new Map(modules.map((m) => [m.id, m]));

const queue = [];
for (const les of lessons || []) {
  const mod = modById.get(les.module_id);
  const course = mod ? courseById.get(mod.course_id) : null;
  if (!course) continue;
  if (COURSE_FILTER && !course.title.toLowerCase().includes(COURSE_FILTER)) continue;
  queue.push({ lesson: les, module: mod, course });
}

console.log(`Found ${queue.length} lesson videos pending Drive -> Bunny migration${COURSE_FILTER ? ` (filter: "${COURSE_FILTER}")` : ""}.\n`);

let ok = 0;
let failed = 0;
for (const item of queue.slice(0, LIMIT)) {
  const { lesson, module: mod, course } = item;
  const label = `${course.title} / ${mod.title} / ${lesson.title}`;
  const t0 = Date.now();
  let success = false;
  let lastErr = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    let videoId = null;
    try {
      const collectionId = await getOrCreateCollection(course.title);
      videoId = await createBunnyVideo(`${mod.title} — ${lesson.title}`.slice(0, 200), collectionId);
      const bytes = await streamDriveToBunny(lesson.drive_file_id, videoId);
      const { error: uErr } = await sb.from("lessons").update({ bunny_video_id: videoId }).eq("id", lesson.id);
      if (uErr) throw new Error(`Supabase update failed: ${uErr.message}`);
      ok++;
      const mb = bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "unknown size";
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`[${ok}/${Math.min(queue.length, LIMIT)}] OK (${mb} in ${sec}s): ${label} -> ${videoId}`);
      success = true;
      break;
    } catch (err) {
      lastErr = err;
      if (videoId) await deleteBunnyVideo(videoId);
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, attempt * 6000));
      }
    }
  }
  if (!success) {
    failed++;
    console.error(`[ERR] ${label}: ${lastErr?.message || "unknown error"}`);
  }
}

console.log(`\nMigration finished! Uploaded & linked: ${ok}, Failed: ${failed}`);
