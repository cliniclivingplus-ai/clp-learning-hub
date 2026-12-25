import { accentFor } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";

/**
 * Course artwork. Uses the uploaded picture when there is one; otherwise draws
 * a cover from the topic's colour and icon, so a new course never shows up as
 * an empty box.
 */
export default function CourseCover({
  title, category, thumbnailUrl, className = "",
}: { title: string; category?: string | null; thumbnailUrl?: string | null; className?: string }) {
  if (thumbnailUrl) {
    return (
      <div className={`aspect-video overflow-hidden ${className}`} style={{ background: "var(--card-secondary)" }}>
        <img src={thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
      </div>
    );
  }
  const accent = accentFor(category);
  const TopicIcon = categoryIcon(category);
  return (
    <div
      className={`aspect-video overflow-hidden relative flex items-center justify-center ${className}`}
      style={{ background: `var(--pop-${accent})` }}
      role="img"
      aria-label={`${title} cover`}
    >
      <span className="absolute left-0 bottom-0 h-[62%] aspect-square rounded-tr-full" style={{ background: `var(--deep-${accent})` }} />
      <span className="absolute right-0 top-0 h-1/2 aspect-square rounded-bl-full" style={{ background: "var(--highlight)" }} />
      <TopicIcon weight="fill" className="relative w-[30%] h-auto" color="white" />
    </div>
  );
}
