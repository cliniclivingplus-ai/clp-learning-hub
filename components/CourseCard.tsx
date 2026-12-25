import Link from "next/link";
import { PlayCircle, Stack } from "@phosphor-icons/react/ssr";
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
      className="card card-hover flex flex-col overflow-hidden h-full"
      style={worldStyle(accentFor(course.category))}
    >
      <CourseCover title={course.title} category={course.category} thumbnailUrl={course.thumbnail_url} />
      <div className="p-5 flex flex-col flex-1">
        {course.category && (
          <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold mb-2" style={{ color: "var(--world-text)" }}>
            <TopicIcon size={15} weight="fill" /> {course.category}
          </p>
        )}
        <h3 className="display text-lg leading-snug" style={{ color: "var(--foreground)" }}>{course.title}</h3>
        {course.description && (
          <p className="text-sm line-clamp-2 leading-relaxed mt-2" style={{ color: "var(--foreground-secondary)" }}>
            {course.description}
          </p>
        )}
        <div className="mt-auto pt-4 flex items-center gap-4 flex-wrap text-[13px]" style={{ color: "var(--foreground-muted)" }}>
          <span className="inline-flex items-center gap-1.5">
            <Stack size={16} /> {modules} module{modules !== 1 ? "s" : ""}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PlayCircle size={16} /> {lessons} lesson{lessons !== 1 ? "s" : ""}
          </span>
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
