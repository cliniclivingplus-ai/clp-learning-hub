import { accentFor } from "@/lib/categoryColor";

/** Initial on a colour that stays the same for the same person. */
export default function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const hue = accentFor(name);
  return (
    <span
      className="display rounded-full flex items-center justify-center flex-shrink-0 text-white"
      style={{
        width: size, height: size, fontSize: size * 0.4,
        background: `linear-gradient(150deg, color-mix(in srgb, var(--pop-${hue}) 55%, var(--deep-${hue})), var(--deep-${hue}) 70%)`,
      }}
      aria-hidden="true"
    >
      {(name || "?")[0].toUpperCase()}
    </span>
  );
}
