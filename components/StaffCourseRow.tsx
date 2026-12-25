import type { ReactNode } from "react";
import Link from "next/link";
import CourseCover from "@/components/CourseCover";

/** One course in the admin and instructor course lists. */
export default function StaffCourseRow({
  basePath, title, category, thumbnailUrl, published, meta, categorySlot,
}: {
  /** Where this course is managed, e.g. /admin/courses/<id>. */
  basePath: string;
  title: string;
  category: string | null;
  thumbnailUrl: string | null;
  published: boolean;
  meta: string;
  /** The category pill: editable for admins, plain for instructors. */
  categorySlot: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 px-4 py-3 border-t first:border-t-0 flex-wrap sm:flex-nowrap" style={{ borderColor: "var(--border-light)" }}>
      <CourseCover title={title} category={category} thumbnailUrl={thumbnailUrl} className="w-24 rounded-lg flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <Link href={`${basePath}/lessons`} className="font-extrabold leading-snug hover:underline">{title}</Link>
        <div className="mt-1.5 flex items-center gap-x-3 gap-y-1.5 flex-wrap text-[13px]" style={{ color: "var(--foreground-muted)" }}>
          {categorySlot}
          <span>{meta}</span>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold mr-auto sm:mr-2" style={{ color: published ? "var(--success)" : "var(--warning)" }}>
          <span className="w-2 h-2 rounded-full" style={{ background: "currentColor" }} aria-hidden="true" />
          {published ? "Live" : "Draft"}
        </span>
        <Link href={basePath} className="px-3 py-1.5 rounded-lg text-[13px] font-bold border" style={{ borderColor: "var(--border)" }}>Details</Link>
        <Link href={`${basePath}/lessons`} className="px-3 py-1.5 rounded-lg text-[13px] font-bold" style={{ background: "var(--primary-light)", color: "var(--primary)" }}>
          Edit lessons
        </Link>
      </div>
    </li>
  );
}
