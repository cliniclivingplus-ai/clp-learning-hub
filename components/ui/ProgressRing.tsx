import type { ReactNode } from "react";

/** Progress as a ring, with whatever belongs in the middle. */
export default function ProgressRing({
  pct, label, size = 112, stroke = 10, onInk = false, children,
}: { pct: number; label: string; size?: number; stroke?: number; onInk?: boolean; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div
      className="relative flex-shrink-0 flex items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar" aria-label={label} aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={onInk ? "rgba(255,255,255,0.24)" : "var(--beige)"} />
        {clamped > 0 && (
          <circle
            className="ring-value" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
            stroke={onInk ? "white" : "var(--pop, var(--primary))"} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamped / 100}
          />
        )}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
