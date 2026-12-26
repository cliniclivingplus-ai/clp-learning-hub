import Link from "next/link";

/** Brand mark: CLP Learning Hub logo with optional role/context subtitle. */
export default function Logo({ href, sub }: { href: string; sub?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 flex-shrink-0">
      <img
        src="/logo.png"
        alt="CLP Learning Hub"
        className="h-9 w-auto object-contain block"
      />
      {sub && (
        <span
          className="text-[11px] font-bold tracking-wide px-2 py-0.5 rounded-full leading-none whitespace-nowrap"
          style={{ background: "var(--primary-light)", color: "var(--primary)" }}
        >
          {sub}
        </span>
      )}
    </Link>
  );
}
