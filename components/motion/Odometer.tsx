"use client";
import { useEffect, useState } from "react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * A number whose digits roll into place, on arrival and again whenever the
 * value changes. Screen readers get the plain number.
 */
export default function Odometer({ value, className = "" }: { value: number | string; className?: string }) {
  const [settled, setSettled] = useState(false);

  // Two frames: the first paints the reels at zero, the second lets them roll.
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setSettled(true)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, []);

  const chars = String(value).split("");
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span className="odo" aria-hidden="true">
        {chars.map((char, i) => {
          // Keyed from the right, so 9 turning into 10 keeps the units reel.
          const key = chars.length - i;
          if (!/\d/.test(char)) return <span key={key}>{char}</span>;
          return (
            <span key={key} className="odo-cell">
              {/* Holds the cell at this digit's own width, so a 1 sits snug. */}
              <span className="invisible">{char}</span>
              <span
                className="odo-reel"
                style={{ transform: `translateY(-${settled ? Number(char) : 0}em)`, transitionDelay: `${i * 70}ms` }}
              >
                {DIGITS.map((d) => <span key={d}>{d}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
