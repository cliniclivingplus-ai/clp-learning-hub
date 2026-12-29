"use client";
import { useEffect, useState } from "react";
import { Sun, Moon, Desktop } from "@phosphor-icons/react";
import { motion } from "framer-motion";

export type Theme = "light" | "system" | "dark";

export const THEME_KEY = "clp-theme";
const THEME_EVENT = "clp-theme-change";

/**
 * Applies a theme by class. globals.css defines light on :root, dark under
 * .dark, and the OS preference under :root:not(.light) - so "system" is the
 * absence of both classes rather than a third set of values.
 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  if (theme === "light") root.classList.add("light");
  if (theme === "dark") root.classList.add("dark");
}

function storedTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "system" || stored === "dark" ? stored : "light";
  } catch {
    return "light"; // Private mode or blocked storage.
  }
}

const isDarkNow = (theme: Theme) =>
  theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

/** Saves and applies a theme, opening it as a circle from the control used. */
export function changeTheme(next: Theme, from?: Element | null) {
  const commit = () => {
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  const looksDifferent = isDarkNow(storedTheme()) !== isDarkNow(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* Still applies for this visit. */ }

  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!looksDifferent || reduce || !doc.startViewTransition) { commit(); return; }

  const box = from?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  doc.startViewTransition(commit).ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.65, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    })
    .catch(() => {}); // The page was hidden or another change overtook this one.
}

/** The saved theme, kept in step between every control on the page. Null until mounted. */
function useTheme() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => { const t = storedTheme(); setTheme(t); setDark(isDarkNow(t)); };
    read();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener(THEME_EVENT, read);
    media.addEventListener("change", read);
    return () => { window.removeEventListener(THEME_EVENT, read); media.removeEventListener("change", read); };
  }, []);
  return { theme, dark };
}

/** One round button that flips between day and night. */
export function ThemeButton({ className = "" }: { className?: string }) {
  const { dark } = useTheme();
  return (
    <button
      type="button"
      onClick={(e) => changeTheme(dark ? "light" : "dark", e.currentTarget)}
      aria-label={dark ? "Switch to day" : "Switch to night"}
      title={dark ? "Switch to day" : "Switch to night"}
      className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 hover:bg-card-secondary ${className}`}
    >
      {dark ? <Sun size={20} weight="fill" /> : <Moon size={20} weight="fill" />}
    </button>
  );
}

/** The same choice as a labelled switch, for the staff rail. */
export function NightSwitch() {
  const { dark } = useTheme();
  return (
    <button
      type="button" role="switch" aria-checked={dark} aria-label="Night mode"
      onClick={(e) => changeTheme(dark ? "light" : "dark", e.currentTarget)}
      className="nav-item w-full h-11 flex items-center gap-3 pl-3 pr-2 text-[15px] font-semibold"
    >
      {dark ? <Moon size={20} weight="fill" className="flex-shrink-0" /> : <Sun size={20} weight="bold" className="flex-shrink-0" />}
      <span className="rail-text flex-1 text-left">Night mode</span>
      <span className="rail-text w-11 h-6 rounded-full p-[3px] flex flex-shrink-0" style={{ background: dark ? "var(--primary)" : "var(--beige)", justifyContent: dark ? "flex-end" : "flex-start" }}>
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className="w-[18px] h-[18px] rounded-full block" style={{ background: dark ? "var(--on-primary)" : "white", boxShadow: "var(--shadow-sm)" }} />
      </span>
    </button>
  );
}

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Day", icon: Sun },
  { value: "system", label: "System", icon: Desktop },
  { value: "dark", label: "Night", icon: Moon },
];

export default function ThemeToggle() {
  const { theme } = useTheme();
  return (
    <div className="segment" role="radiogroup" aria-label="Colour theme">
      {OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = theme === option.value;
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} onClick={(e) => changeTheme(option.value, e.currentTarget)}>
            <Icon size={15} weight={active ? "fill" : "regular"} />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
