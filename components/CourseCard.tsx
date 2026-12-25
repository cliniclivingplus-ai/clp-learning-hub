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
      <div className="px-5 pb-5 flex flex-col flex-1">
        {course.category && (
          <span
            className="self-start -mt-4 relative inline-flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-full text-[13px] font-extrabold text-white"
            style={{ background: "var(--deep)" }}
          >
            <TopicIcon size={16} weight="fill" /> {course.category}
          </span>
        )}
        <h3 className="display text-xl leading-snug mt-3" style={{ color: "var(--foreground)" }}>{course.title}</h3>
        {course.description && (
          <p className="text-[15px] line-clamp-2 leading-relaxed mt-2" style={{ color: "var(--foreground-secondary)" }}>
            {course.description}
          </p>
        )}
        <div className="mt-auto pt-4 flex items-center gap-4 flex-wrap text-[15px] font-bold" style={{ color: "var(--foreground-muted)" }}>
          <span className="inline-flex items-center gap-1.5">
            <Stack size={17} weight="fill" style={{ color: "var(--pop)" }} /> {modules} module{modules !== 1 ? "s" : ""}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PlayCircle size={17} weight="fill" style={{ color: "var(--pop)" }} /> {lessons} lesson{lessons !== 1 ? "s" : ""}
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
