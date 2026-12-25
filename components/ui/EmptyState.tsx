import type { ReactNode } from "react";

/** Composed empty state: an icon, a reason, and a way forward. */
export default function EmptyState({
  icon, title, description, action, tone = "var(--deep-purple)",
}: { icon: ReactNode; title: string; description?: string; action?: ReactNode; tone?: string }) {
  return (
    <div className="card rise flex flex-col items-center text-center px-6 py-14">
      <span
        className="w-14 h-14 mb-5 rounded-2xl flex items-center justify-center text-white [&_svg]:w-7 [&_svg]:h-7"
        style={{ background: tone, boxShadow: `0 14px 28px -14px ${tone}` }}
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="display text-xl mb-2">{title}</h3>
      {description && (
        <p className="max-w-[46ch] mb-6" style={{ color: "var(--foreground-secondary)" }}>{description}</p>
      )}
      {action}
    </div>
  );
}
