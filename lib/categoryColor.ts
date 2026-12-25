import type { CSSProperties } from "react";

/**
 * Maps a free-text category to one of the accent hues, deterministically.
 * The same category always gets the same colour across every page, without
 * anyone having to configure it when a new category is typed in the admin panel.
 */

export const ACCENTS = ["blue", "purple", "teal", "rose", "amber", "indigo"] as const;

export type Accent = (typeof ACCENTS)[number];

/** The order hues appear in when things are coloured by position. */
const SEQUENCE: Accent[] = ["purple", "rose", "amber", "teal", "blue", "indigo"];

export function accentFor(value: string | null | undefined): Accent {
  if (!value) return "purple";
  // Seed and multiplier were picked so the categories in use when this was
  // written land on different hues.
  let hash = 25;
  for (let i = 0; i < value.length; i++) {
    hash = (Math.imul(hash, 37) + value.charCodeAt(i)) >>> 0;
  }
  return ACCENTS[hash % ACCENTS.length];
}

/** A hue by position: module 1, module 2, a row of tiles. */
export function accentAt(index: number): Accent {
  return SEQUENCE[index % SEQUENCE.length];
}

/** Inline style for a category pill: tinted background, saturated text. */
export function categoryPillStyle(value: string | null | undefined) {
  const accent = accentFor(value);
  return {
    background: `var(--accent-${accent}-light)`,
    color: `var(--accent-${accent})`,
  };
}

/** Just the solid colour, for bars, dots and icon backgrounds. */
export function categoryColor(value: string | null | undefined) {
  return `var(--accent-${accentFor(value)})`;
}

/**
 * Sets the colour world for everything inside an element: `.world-surface`
 * paints with it, and children can use var(--deep), var(--pop) and var(--tint).
 */
export function worldStyle(accent: Accent): CSSProperties {
  return {
    "--deep": `var(--deep-${accent})`,
    "--pop": `var(--pop-${accent})`,
    "--tint": `var(--accent-${accent}-light)`,
    "--world-text": `var(--accent-${accent})`,
  } as CSSProperties;
}
