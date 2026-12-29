/** One progress bar for the whole app, with the accessible values built in. */
export default function ProgressBar({
  pct, label, onInk = false, className = "",
}: { pct: number; label: string; onInk?: boolean; className?: string }) {
  return (
    <div
      className={`h-2 rounded-full overflow-hidden ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ background: onInk ? "rgba(255,255,255,0.26)" : "var(--beige)" }}
    >
      <div
        className="bar-value h-full rounded-full"
        style={{
          width: `${pct}%`,
          background: onInk ? "white" : "linear-gradient(90deg, var(--pop, var(--primary)), color-mix(in srgb, var(--pop, var(--primary)) 62%, white))",
        }}
      />
    </div>
  );
}
