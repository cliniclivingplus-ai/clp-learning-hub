/**
 * Scans your Google Drive video folder recursively and links all 9 newly
 * downloaded Kajabi videos (6 Doctor's Training + 3 Plant-Based Nutrition)
 * to their exact lessons in Supabase.
 *
 * Run this right after dragging the 9 MP4 files into Google Drive:
 *   node scripts/link-kajabi-drive-videos.mjs
 */
import { readFileSync } from "node:fs";
import { createSign } from "node:crypto";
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

async function getDriveVideoMap() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.split(String.raw`\n`).join("\n");
  const b64 = (i) => Buffer.from(i).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const url = "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: email, scope: "https://www.googleapis.com/auth/drive.readonly", aud: url, iat: now, exp: now + 3600 }));
  const s = createSign("RSA-SHA256"); s.update(`${h}.${c}`);
  const tokRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${h}.${c}.${b64(s.sign(key))}` }),
  });
  const { access_token } = await tokRes.json();

  const map = new Map();
  async function walk(folderId) {
    let pageToken;
    do {
      const u = new URL("https://www.googleapis.com/drive/v3/files");
      u.searchParams.set("fields", "nextPageToken,files(id,name,mimeType)");
      u.searchParams.set("pageSize", "200");
      u.searchParams.set("q", `'${folderId}' in parents and trashed = false`);
      u.searchParams.set("includeItemsFromAllDrives", "true");
      u.searchParams.set("supportsAllDrives", "true");
      if (pageToken) u.searchParams.set("pageToken", pageToken);
      const r = await fetch(u, { headers: { Authorization: `Bearer ${access_token}` } });
      const d = await r.json();
      for (const f of d.files || []) {
        if (f.mimeType === "application/vnd.google-apps.folder") await walk(f.id);
        else if (f.mimeType?.startsWith("video/")) map.set(f.name.toLowerCase(), f.id);
      }
      pageToken = d.nextPageToken;
    } while (pageToken);
  }
  await walk(process.env.GOOGLE_DRIVE_VIDEO_FOLDER_ID || "1boFXbSm6VvaH0vq65ASN3f2uhtJnmmpI");
  return map;
}

const driveVideos = await getDriveVideoMap();
console.log(`Scanned Drive recursively: ${driveVideos.size} videos visible.\n`);

function findDriveIdByPrefix(prefix) {
  for (const [name, id] of driveVideos.entries()) {
    if (name.startsWith(prefix.toLowerCase())) return id;
  }
  return null;
}

const targets = [
  // 3 Plant-Based Nutrition videos (exact lesson IDs)
  { lessonId: "f37f2e68-d8b6-4eb9-9523-3c1812942405", label: "Nutrition: Marketing - Personal Branding", prefix: "2174203453_" },
  { lessonId: "e5123019-678a-4335-a6ce-2b2aa636deb1", label: "Nutrition: Week 12 Case Study", prefix: "2168850932_" },
  { lessonId: "0c7b203e-8f7a-4bf7-b1ff-96bd21893a93", label: "Nutrition: Week 10 Case Study - Avadoot", prefix: "2168477469_" },
  // 6 Doctor's Training videos (matched by course + lesson slug)
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "introduction-to-functional-medicine-the-model-of-care", label: "Doctors: Model of Care", prefix: "2200116238_" },
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "introduction-to-lifestyle-medicine", label: "Doctors: Lifestyle Medicine", prefix: "2200116239_" },
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "the-45-minute-clp-assessment", label: "Doctors: 45-Minute CLP Assessment", prefix: "2200116240_" },
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "part-1", label: "Doctors: AIC Nutraceuticals Part 1", prefix: "2200276608_" },
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "part-2", label: "Doctors: AIC Nutraceuticals Part 2", prefix: "2200276846_" },
  { courseId: "08d5d05e-33f5-476d-bf51-e7ee22278e42", slug: "deep-dive", label: "Doctors: AIC Nutraceuticals Deep Dive", prefix: "2200276906_" },
];

let linked = 0, missing = 0;
for (const t of targets) {
  const driveId = findDriveIdByPrefix(t.prefix);
  if (!driveId) {
    console.log(`  [WAITING] ${t.label} (no Drive file starting with ${t.prefix})`);
    missing++;
    continue;
  }
  let lessonId = t.lessonId;
  if (!lessonId) {
    const { data: mods } = await sb.from("modules").select("id").eq("course_id", t.courseId);
    const { data: les } = await sb.from("lessons")
      .select("id").in("module_id", mods.map(m => m.id)).eq("slug", t.slug).single();
    lessonId = les.id;
  }
  const { error } = await sb.from("lessons").update({ drive_file_id: driveId }).eq("id", lessonId);
  if (error) throw new Error(`Failed updating ${t.label}: ${error.message}`);
  console.log(`  [LINKED]  ${t.label} -> ${driveId}`);
  linked++;
}

console.log(`\nDone! Linked: ${linked}/9, Waiting for Drive upload: ${missing}/9.`);
