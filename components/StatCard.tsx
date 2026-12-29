import type { ReactNode } from "react";
import Odometer from "@/components/motion/Odometer";

export type StatAccent =
  | "blue" | "purple" | "teal" | "rose" | "amber" | "indigo"
  | "success" | "warning" | "danger" | "info" | "primary";

/** Status names share the tile colours, so callers can use whichever reads best. */
const HUE: Partial<Record<StatAccent, string>> = {
  success: "teal", warning: "amber", danger: "rose", info: "blue", primary: "purple",
};

/** One number with its icon and label. The digits roll into place. */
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
      className="card relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-5 min-h-[7.75rem]"
      style={{
        backgroundImage: `radial-gradient(9rem 7rem at 100% 0%, color-mix(in srgb, var(--pop-${hue}) 30%, transparent), transparent 75%)`,
        ...(highlight ? { borderColor: `var(--accent-${hue})` } : null),
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold leading-snug" style={{ color: "var(--foreground-secondary)" }}>{label}</span>
        <span className="flex-shrink-0 [&_svg]:w-[22px] [&_svg]:h-[22px]" style={{ color: `var(--accent-${hue})` }} aria-hidden="true">{icon}</span>
      </div>
      <div className="flex items-end gap-2.5">
        <span className="display text-[2.5rem] leading-none"><Odometer value={value} /></span>
        {highlight && <span className="lamp mb-1.5" aria-hidden="true" />}
      </div>
    </div>
  );
}
