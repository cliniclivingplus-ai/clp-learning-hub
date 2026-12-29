import Link from "next/link";

/**
 * The brand mark. The name is live text rather than part of the picture, so it
 * stays readable on both the day and the night background.
 */
export default function Logo({ href, sub, markOnly = false }: { href: string; sub?: string; markOnly?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-3 flex-shrink-0 min-w-0" aria-label={`CLP Learning Hub${sub ? `, ${sub}` : ""}`}>
      <img src="/logo-mark.png" alt="" width={44} height={34} className="block w-11 h-auto flex-shrink-0" />
      {!markOnly && (
        <span className="rail-text leading-none">
          <span className="display block text-[19px]" style={{ color: "var(--foreground)" }}>CLP</span>
          <span className="block text-[12px] font-semibold mt-1" style={{ color: "var(--foreground-secondary)" }}>{sub ?? "Learning Hub"}</span>
        </span>
      )}
    </Link>
  );
}
