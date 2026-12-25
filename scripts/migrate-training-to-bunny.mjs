/**
 * Migrates all Staff Training videos (`training_lessons`) from Google Drive ->
 * Bunny Stream (under a "Staff Training" collection) and updates
 * `training_lessons.bunny_video_id` in Supabase.
 *
 * Prerequisite: Run supabase/migrations/027_training_bunny_stream.sql in Supabase SQL Editor.
 *
 * Usage:
 *   node --dns-result-order=ipv4first scripts/migrate-training-to-bunny.mjs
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
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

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
  const d = await res.json();
  cachedDriveTok = { tok: d.access_token, exp: Date.now() + d.expires_in * 1000 };
  return d.access_token;
}

async function getOrCreateCollection(name) {
  const listRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/collections?page=1&itemsPerPage=100`,
    { headers: { AccessKey: BUNNY_KEY, Accept: "application/json" } }
  );
  if (listRes.ok) {
    const d = await listRes.json();
    const found = (d.items || []).find((c) => c.name === name);
    if (found) return found.guid;
  }
  const createRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/collections`,
    {
      method: "POST",
      headers: { AccessKey: BUNNY_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ name }),
    }
  );
  return (await createRes.json()).guid;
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
  if (!res.ok) throw new Error(`Create video failed: ${res.status}`);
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
  if (!driveRes.ok || !driveRes.body) throw new Error(`Drive download failed (${driveRes.status})`);
  const contentLength = driveRes.headers.get("content-length");
  const headers = { AccessKey: BUNNY_KEY, "Content-Type": "application/octet-stream" };
  if (contentLength) headers["Content-Length"] = contentLength;

  const uploadRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(LIBRARY_ID)}/videos/${encodeURIComponent(bunnyVideoId)}`,
    { method: "PUT", headers, body: driveRes.body, duplex: "half" }
  );
  if (!uploadRes.ok) throw new Error(`Bunny upload failed (${uploadRes.status})`);
  return Number(contentLength || 0);
}

const { data: mods } = await sb.from("training_modules").select("id, title, order").order("order");
const modById = new Map((mods || []).map((m) => [m.id, m]));

const { data: lessons, error } = await sb
  .from("training_lessons")
  .select("id, module_id, title, order, drive_file_id, bunny_video_id")
  .not("drive_file_id", "is", null)
  .is("bunny_video_id", null)
  .order("order");

if (error) {
  console.error("Query failed (run supabase/migrations/027_training_bunny_stream.sql first):", error.message);
  process.exit(1);
}

console.log(`Found ${(lessons || []).length} Staff Training videos pending migration.\n`);
const collectionId = await getOrCreateCollection("Staff Training");

let ok = 0, failed = 0;
for (const les of lessons || []) {
  const mod = modById.get(les.module_id);
  const label = `${mod?.title || "Staff Training"} / ${les.title}`;
  const t0 = Date.now();
  let success = false, lastErr = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    let videoId = null;
    try {
      videoId = await createBunnyVideo(`${mod?.title || "Training"} — ${les.title}`.slice(0, 200), collectionId);
      const bytes = await streamDriveToBunny(les.drive_file_id, videoId);
      const { error: uErr } = await sb.from("training_lessons").update({ bunny_video_id: videoId }).eq("id", les.id);
      if (uErr) throw new Error(uErr.message);
      ok++;
      console.log(`[${ok}/${lessons.length}] OK (${(bytes / 1024 / 1024).toFixed(1)} MB in ${((Date.now() - t0) / 1000).toFixed(1)}s): ${label} -> ${videoId}`);
      success = true;
      break;
    } catch (e) {
      lastErr = e;
      if (videoId) await deleteBunnyVideo(videoId);
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 6000));
    }
  }
  if (!success) {
    failed++;
    console.error(`[ERR] ${label}: ${lastErr?.message}`);
  }
}

console.log(`\nStaff Training migration finished! Uploaded & linked: ${ok}, Failed: ${failed}`);
