import Link from "next/link";

/** Brand mark: a play button on the brand gradient, with the clinic name. */
export default function Logo({ href, sub }: { href: string; sub?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 flex-shrink-0">
      {/* The gradient is CSS, not an SVG <defs>: the logo appears twice on staff
          pages, and a second copy would point at an id inside a hidden header. */}
      <span
        className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center flex-shrink-0"
        style={{ background: "linear-gradient(135deg, var(--pop-purple), var(--deep-purple) 55%, var(--pop-blue))" }}
        aria-hidden="true"
      >
        <svg width="34" height="34" viewBox="0 0 38 38">
          <path d="M14.5 12.2c0-1.5 1.6-2.4 2.9-1.6l10 6.2c1.2.8 1.2 2.5 0 3.3l-10 6.2c-1.3.8-2.9-.1-2.9-1.6Z" fill="white" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="display block text-base whitespace-nowrap">CLP Learning Hub</span>
        {sub && <span className="block text-[13px] font-bold" style={{ color: "var(--foreground-muted)" }}>{sub}</span>}
      </span>
    </Link>
  );
}
