"use client";
import { useRef, useState } from "react";
import { CollapseList } from "@/components/motion/Collapse";
import { createClient } from "@/lib/supabase/client";
import { uploadLessonResource, describeResourceError } from "@/lib/lessonResources";
import {
  FilePdf, Image as ImageIcon, FileXls, FileCsv, FileDoc, FileZip, File as FileIcon,
  UploadSimple, X,
} from "@phosphor-icons/react";
import Comet from "@/components/ui/Comet";

export type Resource = { id: string; url: string; name: string };

function ResourceFileIcon({ name }: { name: string }) {
  const props = { size: 20, weight: "fill" as const, style: { color: "var(--primary)" }, className: "flex-shrink-0" };
  if (/\.(jpe?g|png|webp|gif|svg)$/i.test(name)) return <ImageIcon {...props} />;
  if (/\.pdf$/i.test(name)) return <FilePdf {...props} />;
  if (/\.csv$/i.test(name)) return <FileCsv {...props} />;
  if (/\.(xlsx?|ods)$/i.test(name)) return <FileXls {...props} />;
  if (/\.(docx?|rtf|odt)$/i.test(name)) return <FileDoc {...props} />;
  if (/\.(zip|rar|7z|tar|gz)$/i.test(name)) return <FileZip {...props} />;
  return <FileIcon {...props} />;
}

/**
 * Upload any number of teaching files (PDF, Excel, CSV, Word, ZIP, images, etc.)
 * straight into the lesson-resources bucket.
 */
export default function ResourceList({
  label,
  prefix,
  lessonId,
  moduleId,
  resources,
  onChange,
}: {
  label: string;
  /** Storage path prefix, e.g. `lessons/{lessonId}` or `modules/{moduleId}`. */
  prefix: string;
  lessonId?: string;
  moduleId?: string;
  resources: Resource[];
  onChange: (resources: Resource[]) => void;
}) {
  const supabase = createClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePick = () => inputRef.current?.click();

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    let current = [...resources];

    for (const file of files) {
      const problem = describeResourceError(file);
      if (problem) { setError(`${file.name}: ${problem}`); continue; }

      setUploading(true);
      setError(null);
      try {
        const { url, name } = await uploadLessonResource(supabase, file, prefix);
        const res = await fetch("/api/resources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId, moduleId, url, name }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to save attachment.");
        current = [...current, { id: data.id, url: data.url, name: data.name }];
        onChange(current);
      } catch (err: any) {
        setError(err?.message || "Upload failed.");
      } finally {
        setUploading(false);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleRemove = async (resourceId: string) => {
    onChange(resources.filter(r => r.id !== resourceId));
    await fetch(`/api/resources/${resourceId}`, { method: "DELETE" });
  };

  return (
    <div>
      <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>{label}</label>
      <p className="text-[13px] mb-3" style={{ color: "var(--foreground-muted)" }}>
        Upload any teaching files directly (PDF, Excel, CSV, Word, PowerPoint, ZIP, images, etc.) up to 45 MB each.
      </p>

      {resources.length > 0 && (
        <CollapseList items={resources} getKey={(r) => r.id} gap={8} className="mb-1">
          {(r) => (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ borderColor: "var(--border)", background: "var(--card-secondary)" }}>
              <ResourceFileIcon name={r.name} />
              <a href={r.url} target="_blank" rel="noopener" className="text-[15px] font-semibold truncate flex-1" style={{ color: "var(--primary)" }}>
                {r.name}
              </a>
              <button type="button" onClick={() => handleRemove(r.id)}
                className="p-1.5 rounded-lg flex-shrink-0" style={{ color: "var(--foreground-muted)" }} aria-label={`Remove ${r.name}`}>
                <X size={14} weight="bold" />
              </button>
            </div>
          )}
        </CollapseList>
      )}

      <button type="button" onClick={handlePick} disabled={uploading}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed text-[15px] font-semibold disabled:opacity-60"
        style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
        {uploading ? (
          <><Comet size={16} /> Uploading...</>
        ) : (
          <><UploadSimple size={16} weight="bold" /> {resources.length > 0 ? "Add another file" : "Upload files (PDF, Excel, CSV, Word, ZIP, images…)"}</>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="text-[13px] mt-2" style={{ color: "var(--danger)" }}>{error}</p>}
    </div>
  );
}
