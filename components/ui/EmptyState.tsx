import type { ReactNode } from "react";

/** Composed empty state: a cheerful picture, a reason, and a way forward. */
export default function EmptyState({
  icon, title, description, action, tone = "var(--deep-purple)",
}: { icon: ReactNode; title: string; description?: string; action?: ReactNode; tone?: string }) {
  return (
    <div className="card rise flex flex-col items-center text-center px-6 py-14">
      <div className="relative w-32 h-24 mb-6" aria-hidden="true">
        <span className="absolute left-0 bottom-0 w-14 h-14 rounded-tr-full" style={{ background: "var(--pop-rose)" }} />
        <span className="absolute right-0 top-0 w-14 h-14 rounded-bl-full" style={{ background: "var(--pop-teal)" }} />
        <span className="absolute right-2 bottom-1 w-8 h-8 rounded-full" style={{ background: "var(--highlight)" }} />
        <span
          className="absolute inset-0 m-auto w-16 h-16 rounded-2xl flex items-center justify-center text-white [&_svg]:w-8 [&_svg]:h-8"
          style={{ background: tone }}
        >
          {icon}
        </span>
      </div>
      <h3 className="display text-2xl mb-2">{title}</h3>
      {description && (
        <p className="max-w-[46ch] mb-6" style={{ color: "var(--foreground-secondary)" }}>{description}</p>
      )}
      {action}
    </div>
  );
}
