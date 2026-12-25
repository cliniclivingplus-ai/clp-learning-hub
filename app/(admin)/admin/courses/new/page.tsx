"use client";
import { useState, useEffect } from "react";
import { useStaffBasePath } from "@/lib/useStaffBasePath";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function NewCoursePage() {
  const base = useStaffBasePath();
  const router = useRouter();
  const supabase = createClient();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [existingCategories, setExistingCategories] = useState<string[]>([]);
  const [published, setPublished] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Whatever categories are actually in use, not a hardcoded guess that
  // drifts from reality the moment someone types a new one elsewhere.
  useEffect(() => {
    supabase.from("courses").select("category").not("category", "is", null).then(({ data }) => {
      const unique = Array.from(new Set((data || []).map((c) => c.category as string))).sort();
      setExistingCategories(unique);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateSlug = (text: string) =>
    text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) setSlug(generateSlug(val));
  };

  const handleCreate = async () => {
    if (!title || !slug) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, slug, description, category, published }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.message || "Failed to create course."); return; }
    router.push(`${base}/courses/${data.id}/lessons`);
    router.refresh();
  };

  return (
    <div className="p-5 sm:p-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href={`${base}/courses`} className="text-[15px] inline-flex items-center gap-1.5" style={{ color: "var(--foreground-secondary)" }}><ArrowLeft size={14} weight="bold" /> Courses</Link>
        <span style={{ color: "var(--foreground-muted)" }}>/</span>
        <span className="text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>New Course</span>
      </div>
      <h1 className="text-2xl md:text-3xl mb-8" style={{ color: "var(--foreground)" }}>Create New Course</h1>
      <div className="card p-6 space-y-5">
        <div>
          <label className="block text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>Course Title *</label>
          <input type="text" value={title} onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g. Gut Health Foundations"
            className="w-full px-4 py-2.5 rounded-xl border-2 text-[15px]"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
        </div>
        <div>
          <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>URL Slug *</label>
          <p className="text-[13px] mb-2" style={{ color: "var(--foreground-muted)" }}>Auto-generated from title.</p>
          <div className="flex items-center gap-2">
            <span className="text-[15px] px-3 py-2.5 rounded-xl border" style={{ borderColor: "var(--border)", background: "var(--card-secondary)", color: "var(--foreground-muted)" }}>/courses/</span>
            <input type="text" value={slug} onChange={(e) => { setSlugManuallyEdited(true); setSlug(generateSlug(e.target.value)); }}
              placeholder="gut-health-foundations"
              className="flex-1 px-4 py-2.5 rounded-xl border-2 text-[15px]"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          </div>
        </div>
        <div>
          <label className="block text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="What will patients learn from this course?" rows={4}
            className="w-full px-4 py-2.5 rounded-xl border-2 text-[15px] resize-none"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
        </div>
        <div>
          <label className="block text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>Category</label>
          <p className="text-[13px] mb-2" style={{ color: "var(--foreground-muted)" }}>
            Pick an existing one or type a new category - it gets its own colour automatically.
          </p>
          <input list="new-course-categories" value={category} onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Heart Health"
            className="w-full px-4 py-2.5 rounded-xl border-2 text-[15px]"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          <datalist id="new-course-categories">
            {existingCategories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: "var(--card-secondary)", border: "1px solid var(--border)" }}>
          <div>
            <p className="text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>Publish Course</p>
            <p className="text-[13px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>Visible in the patient catalog when published.</p>
          </div>
          <button onClick={() => setPublished(!published)} className="relative w-12 h-6 rounded-full transition-all flex-shrink-0" style={{ background: published ? "var(--primary)" : "var(--border)" }}>
            <span className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all" style={{ left: published ? "26px" : "4px" }} />
          </button>
        </div>
        {error && <p className="text-[13px]" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex items-center gap-3 pt-2">
          <button onClick={handleCreate} disabled={loading || !title || !slug}
            className="px-6 py-2.5 rounded-xl text-white text-[15px] font-bold primary-gradient disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? "Creating..." : <span className="inline-flex items-center gap-1.5">Create course and add lessons <ArrowRight size={14} weight="bold" /></span>}
          </button>
          <Link href={`${base}/courses`} className="px-6 py-2.5 rounded-xl text-[15px] font-bold border" style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
