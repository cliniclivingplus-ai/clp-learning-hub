/** One progress bar for the whole app, with the accessible values built in. */
export default function ProgressBar({
  pct, label, onInk = false, className = "",
}: { pct: number; label: string; onInk?: boolean; className?: string }) {
  return (
    <div
      className={`h-3 rounded-full overflow-hidden ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ background: onInk ? "rgba(0,0,0,0.25)" : "var(--beige)" }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${pct}%`, background: onInk ? "var(--highlight)" : "var(--pop, var(--primary))" }}
      />
    </div>
  );
}
