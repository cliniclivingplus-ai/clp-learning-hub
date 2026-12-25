import Link from "next/link";

/** Brand mark: a play button made of the palette, with the clinic name. */
export default function Logo({ href, sub }: { href: string; sub?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 flex-shrink-0">
      <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true" className="flex-shrink-0">
        <rect width="38" height="38" rx="12" fill="var(--deep-purple)" />
        <path d="M0 26a12 12 0 0 1 12 12A12 12 0 0 1 0 26Z" fill="var(--pop-rose)" />
        <path d="M26 0a12 12 0 0 1 12 12A12 12 0 0 1 26 0Z" fill="var(--pop-teal)" />
        <path d="M14.5 12.2c0-1.5 1.6-2.4 2.9-1.6l10 6.2c1.2.8 1.2 2.5 0 3.3l-10 6.2c-1.3.8-2.9-.1-2.9-1.6Z" fill="var(--highlight)" />
      </svg>
      <span className="leading-tight">
        <span className="display block text-[17px] whitespace-nowrap">CLP Learning Hub</span>
        {sub && <span className="block text-[13px] font-bold" style={{ color: "var(--foreground-muted)" }}>{sub}</span>}
      </span>
    </Link>
  );
}
