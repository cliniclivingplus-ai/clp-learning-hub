import type { ReactNode } from "react";

export type StatAccent =
  | "blue" | "purple" | "teal" | "rose" | "amber" | "indigo"
  | "success" | "warning" | "danger" | "info" | "primary";

/** Status names share the tile colours, so callers can use whichever reads best. */
const HUE: Partial<Record<StatAccent, string>> = {
  success: "teal", warning: "amber", danger: "rose", info: "blue", primary: "purple",
};

/** One number with its icon and label. */
export default function StatCard({
  label, value, icon, accent = "blue", highlight = false,
}: {
  label: string;
  value: number | string;
  icon: ReactNode;
  accent?: StatAccent;
  /** Draws attention to a tile that needs action, e.g. a grading backlog. */
  highlight?: boolean;
}) {
  const hue = HUE[accent] ?? accent;
  return (
    <div
      className="card p-4 flex items-center gap-3.5"
      style={highlight ? { boxShadow: `0 0 0 2px var(--accent-${hue}), var(--shadow-md)` } : undefined}
    >
      <span
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 [&_svg]:w-5 [&_svg]:h-5"
        style={{ background: `var(--accent-${hue}-light)`, color: `var(--accent-${hue})` }}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="display text-2xl leading-none tabular">{value}</div>
        <div className="text-[13px] mt-1 leading-snug" style={{ color: "var(--foreground-secondary)" }}>{label}</div>
      </div>
    </div>
  );
}
