import Link from "next/link";
import CourseCover from "@/components/CourseCover";
import { Stars } from "@/components/StarRating";
import { accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";

export type CourseCardData = {
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  thumbnail_url?: string | null;
  avg_rating?: number | string | null;
  review_count?: number | null;
};

export default function CourseCard({
  course, modules, lessons,
}: { course: CourseCardData; modules: number; lessons: number }) {
  const rating = Number(course.avg_rating) || 0;
  const TopicIcon = categoryIcon(course.category);
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="card card-hover flex flex-col p-2.5 h-full"
      style={worldStyle(accentFor(course.category))}
    >
      <CourseCover title={course.title} category={course.category} thumbnailUrl={course.thumbnail_url} className="rounded-[18px]" />
      <div className="px-3 pt-4 pb-3 flex flex-col flex-1">
        {course.category && (
          <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold mb-1.5" style={{ color: "var(--world-text)" }}>
            <TopicIcon size={15} weight="fill" /> {course.category}
          </p>
        )}
        <h3 className="display text-xl leading-snug" style={{ color: "var(--foreground)" }}>{course.title}</h3>
        {course.description && (
          <p className="text-[15px] line-clamp-2 leading-relaxed mt-2" style={{ color: "var(--foreground-secondary)" }}>
            {course.description}
          </p>
        )}
        <div className="mt-auto pt-4 flex items-center justify-between gap-3 flex-wrap text-[13px] font-medium" style={{ color: "var(--foreground-muted)" }}>
          <span>{modules} module{modules !== 1 ? "s" : ""}, {lessons} lesson{lessons !== 1 ? "s" : ""}</span>
          {(course.review_count ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Stars value={rating} size={14} /> {rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
