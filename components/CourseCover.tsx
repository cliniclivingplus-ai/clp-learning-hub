import { accentFor, worldStyle } from "@/lib/categoryColor";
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
      className={`world-surface aspect-video overflow-hidden relative flex items-center justify-center ${className}`}
      style={worldStyle(accent)}
      role="img"
      aria-label={`${title} cover`}
    >
      <span className="glass w-[22%] min-w-7 aspect-square rounded-[24%] flex items-center justify-center">
        <TopicIcon weight="duotone" className="w-1/2 h-auto" color="white" />
      </span>
    </div>
  );
}
