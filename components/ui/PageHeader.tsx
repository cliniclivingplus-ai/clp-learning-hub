import type { ReactNode } from "react";

/** Consistent page title block: title, description, and optional actions. */
export default function PageHeader({
  eyebrow, title, description, actions,
}: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-6 flex-wrap">
      <div className="min-w-0">
        {eyebrow && <p className="text-[15px] font-bold mb-1.5" style={{ color: "var(--primary)" }}>{eyebrow}</p>}
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: "var(--foreground)" }}>{title}</h1>
        {description && (
          <p className="text-[15px] mt-1 max-w-[62ch] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
    </header>
  );
}
