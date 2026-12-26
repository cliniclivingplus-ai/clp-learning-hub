"use client";
import type { SupabaseClient } from "@supabase/supabase-js";

export const LESSON_RESOURCES_BUCKET = "lesson-resources";

// Supabase's own project-wide upload cap is 50 MB regardless of what the
// bucket's own file_size_limit says (hit this for real with an 86.9 MB
// cookbook - see migration 019's Drive fallback). Stay under it here.
export const MAX_RESOURCE_BYTES = 45 * 1024 * 1024;

// Block executable/script files for safety; allow all documents, spreadsheets,
// archives, images, audio, and reference files.
const BLOCKED_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "msi", "sh", "ps1", "vbs", "com", "scr", "dll", "app", "dmg",
]);

export function describeResourceError(file: File): string | null {
  if (file.size > MAX_RESOURCE_BYTES) {
    return "File is larger than 45 MB - too big for direct upload. Put it on Google Drive instead and link it in the notes.";
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    return `Executable files (.${ext}) are not allowed for security reasons.`;
  }
  return null;
}

/**
 * Public bucket (migration 019 / 028) - accepts any non-executable teaching
 * file (PDF, CSV, Excel, Word, PowerPoint, ZIP, images, etc.).
 */
export async function uploadLessonResource(
  supabase: SupabaseClient,
  file: File,
  prefix: string
): Promise<{ url: string; name: string }> {
  const rawExt = file.name.includes(".") ? file.name.split(".").pop()?.toLowerCase() : "";
  const safeExt = rawExt && /^[a-z0-9]{1,10}$/.test(rawExt) ? rawExt : "bin";
  const path = `${prefix}/${crypto.randomUUID()}.${safeExt}`;
  const { error } = await supabase.storage.from(LESSON_RESOURCES_BUCKET).upload(path, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw error;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return { url: `${base}/storage/v1/object/public/${LESSON_RESOURCES_BUCKET}/${path}`, name: file.name };
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
