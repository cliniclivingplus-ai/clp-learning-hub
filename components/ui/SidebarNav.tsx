"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  SquaresFour, BookOpen, GraduationCap, Certificate, UserCircle,
  ClipboardText, Users, PencilLine, Globe, ChalkboardTeacher, Question, ChartLineUp,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

const ICONS: Record<string, Icon> = {
  dashboard: SquaresFour,
  analytics: ChartLineUp,
  courses: BookOpen,
  learning: GraduationCap,
  certificates: Certificate,
  profile: UserCircle,
  enrollments: ClipboardText,
  people: Users,
  grading: PencilLine,
  published: Globe,
  training: ChalkboardTeacher,
  guide: Question,
};

export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  /** Starts a new labelled group above this item. */
  group?: string;
  /** How many things are waiting there. Hidden at zero. */
  badge?: number;
};

export const navIcon = (item: NavItem) => ICONS[item.icon];

export default function SidebarNav({
  items, onPoint,
}: {
  items: NavItem[];
  /** Tells the rail which item is under the pointer, for the collapsed tooltip. */
  onPoint: (target: { label: string; element: HTMLElement } | null) => void;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();

  return (
    <motion.nav layoutScroll className="flex-1 min-h-0 px-3.5 py-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none]" aria-label="Sections">
      {items.map((item) => {
        // Exact match for index routes, prefix match for their children.
        const isIndex = item.href.split("/").length <= 2;
        const active = isIndex ? pathname === item.href : pathname.startsWith(item.href);
        const IconComponent = ICONS[item.icon];
        const badge = item.badge ?? 0;
        const tip = badge > 0 ? `${item.label}, ${badge} waiting` : item.label;

        return (
          <div key={item.href}>
            {item.group && (
              <p className="rail-group px-3 pt-4 pb-1.5 text-[13px] font-semibold" style={{ color: "var(--foreground-muted)" }}>
                <span className="rail-text">{item.group}</span>
              </p>
            )}
            <Link
              href={item.href}
              data-active={active}
              aria-current={active ? "page" : undefined}
              aria-label={tip}
              onMouseEnter={(e) => onPoint({ label: tip, element: e.currentTarget })}
              onMouseLeave={() => onPoint(null)}
              onFocus={(e) => onPoint({ label: tip, element: e.currentTarget })}
              onBlur={() => onPoint(null)}
              className="nav-item h-11 mb-0.5 flex items-center gap-3 px-3 text-[15px] font-semibold"
            >
              {active && (
                <motion.span
                  layoutId="rail-lens" className="lens absolute inset-0"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative flex-shrink-0" style={active ? { color: "var(--primary)" } : undefined}>
                <IconComponent size={20} weight={active ? "fill" : "bold"} />
                {badge > 0 && <span className="rail-dot lamp absolute -top-1 -right-1.5" />}
              </span>
              <span className="rail-text relative flex-1 truncate">{item.label}</span>
              {badge > 0 && (
                <span
                  className="rail-text relative min-w-6 h-6 px-1.5 rounded-full text-[12px] font-bold tabular flex items-center justify-center"
                  style={{ background: "var(--highlight)", color: "var(--on-highlight)" }}
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </Link>
          </div>
        );
      })}
    </motion.nav>
  );
}
