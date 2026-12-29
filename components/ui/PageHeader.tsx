import type { ReactNode } from "react";

/** The title of a page, one line about it, and what you can do here. */
export default function PageHeader({
  eyebrow, title, description, actions,
}: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex items-end justify-between gap-x-8 gap-y-4 flex-wrap">
      <div className="min-w-0">
        {eyebrow && <p className="text-[15px] font-semibold mb-1.5" style={{ color: "var(--primary)" }}>{eyebrow}</p>}
        <h1 className="text-3xl md:text-4xl" style={{ color: "var(--foreground)" }}>{title}</h1>
        {description && (
          <p className="text-[15px] mt-2 max-w-[62ch] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </header>
  );
}
