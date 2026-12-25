import type { ReactNode } from "react";

export type StatAccent =
  | "blue" | "purple" | "teal" | "rose" | "amber" | "indigo"
  | "success" | "warning" | "danger" | "info" | "primary";

/** Status names share the tile colours, so callers can use whichever reads best. */
const HUE: Partial<Record<StatAccent, string>> = {
  success: "teal", warning: "amber", danger: "rose", info: "blue", primary: "purple",
};

/** A solid colour tile with one big number. */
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
      className="relative overflow-hidden rounded-[22px] p-5 text-white"
      style={{
        background: `var(--deep-${hue})`,
        boxShadow: highlight ? "0 0 0 4px var(--highlight)" : undefined,
      }}
    >
      <span className="absolute -right-5 -top-5 w-20 h-20 rounded-full" style={{ background: `var(--pop-${hue})` }} aria-hidden="true" />
      <span className="absolute right-3.5 top-3.5" aria-hidden="true">{icon}</span>
      <div className="display text-4xl leading-none pt-4">{value}</div>
      <div className="text-[15px] font-bold mt-2 leading-snug">{label}</div>
    </div>
  );
}
