/** A tick that draws itself. Takes its colour from the text around it. */
export default function DrawCheck({ size = 18, strokeWidth = 2.6 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg className="draw flex-shrink-0" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12.8l4.6 4.6L19.2 7.2" pathLength={1}
        stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}
