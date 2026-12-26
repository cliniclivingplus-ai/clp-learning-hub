"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartPieSlice, BookOpen, GraduationCap, Certificate, UserCircle,
  ClipboardText, Users, PencilLine, Globe, ChalkboardTeacher, Question, ChartLineUp,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

const ICONS: Record<string, Icon> = {
  dashboard: ChartPieSlice,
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

/** Each destination keeps its own colour, so the menu can be scanned by hue. */
const HUES: Record<string, string> = {
  dashboard: "purple", analytics: "blue", courses: "blue", learning: "purple", certificates: "amber", profile: "indigo",
  enrollments: "rose", people: "teal", grading: "amber", published: "teal", training: "indigo", guide: "teal",
};

export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  /** Starts a new labelled group above this item. */
  group?: string;
};

export default function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 px-3 py-2 overflow-y-auto">
      {items.map((item) => {
        // Exact match for index routes, prefix match for their children.
        const isIndex = item.href.split("/").length <= 2;
        const active = isIndex ? pathname === item.href : pathname.startsWith(item.href);
        const IconComponent = ICONS[item.icon];

        return (
          <div key={item.href}>
            {item.group && (
              <p className="px-3 pt-4 pb-1 text-[13px] font-bold" style={{ color: "var(--foreground-muted)" }}>{item.group}</p>
            )}
            <Link
              href={item.href}
              data-active={active}
              aria-current={active ? "page" : undefined}
              className="nav-item flex items-center gap-3 px-2.5 py-1.5 rounded-xl text-[15px] font-bold"
            >
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `var(--accent-${HUES[item.icon] ?? "purple"}-light)`, color: `var(--accent-${HUES[item.icon] ?? "purple"})` }}
              >
                <IconComponent size={17} weight="fill" />
              </span>
              <span>{item.label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
