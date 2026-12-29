/** The waiting mark: a comet on a ring. Takes its colour from the text around it. */
export default function Comet({ size = 18, thickness }: { size?: number; thickness?: number }) {
  return (
    <span
      className="comet flex-shrink-0"
      style={{ width: size, height: size, "--comet": `${thickness ?? Math.max(2, Math.round(size / 9))}px` } as React.CSSProperties}
      aria-hidden="true"
    />
  );
}

/** A whole page or panel that is still loading and has no known shape. */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 min-h-[50vh]" role="status" style={{ color: "var(--primary)" }}>
      <Comet size={52} />
      <span className="text-[15px] font-semibold" style={{ color: "var(--foreground-secondary)" }}>{label}</span>
    </div>
  );
}
