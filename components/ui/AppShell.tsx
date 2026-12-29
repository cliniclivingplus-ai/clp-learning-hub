"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CaretLeft, CaretRight, List, MagnifyingGlass, X } from "@phosphor-icons/react";
import SidebarNav, { type NavItem } from "./SidebarNav";
import CommandPalette from "./CommandPalette";
import Logo from "./Logo";
import Avatar from "./Avatar";
import SignOutButton from "@/components/SignOutButton";
import { NightSwitch, ThemeButton } from "@/components/ThemeToggle";

type Props = {
  brandHref: string;
  roleLabel: string;
  navItems: NavItem[];
  userName: string;
  userEmail: string;
  children: React.ReactNode;
};

/**
 * The staff workspace: admins and instructors get a floating glass rail.
 * Learners use SiteHeader instead.
 *
 * The rail collapses to icons. That choice lives in <html data-rail> and
 * localStorage; the script in app/layout.tsx restores it before first paint.
 * Below lg the rail becomes a drawer behind a header button, so the content
 * gets the full width of a phone.
 */
export default function AppShell({
  brandHref, roleLabel, navItems, userName, userEmail, children,
}: Props) {
  const pathname = usePathname();
  const asideRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);

  useEffect(() => { setCollapsed(document.documentElement.dataset.rail === "collapsed"); }, []);

  const toggleRail = () => {
    const next = !collapsed;
    setCollapsed(next);
    setTip(null);
    if (next) document.documentElement.dataset.rail = "collapsed";
    else delete document.documentElement.dataset.rail;
    try { localStorage.setItem("clp-rail", next ? "collapsed" : "open"); } catch { /* Still applies for this visit. */ }
  };

  // Following a link inside the drawer should leave you on the new page, not
  // staring at the menu you tapped through.
  useEffect(() => { setOpen(false); setTip(null); }, [pathname]);

  // A drawer over the page must not let the page scroll behind it.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(false); setPalette((v) => !v); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closePalette = useCallback(() => setPalette(false), []);

  const point = useCallback((target: { label: string; element: HTMLElement } | null) => {
    const rail = asideRef.current;
    if (!target || !rail) { setTip(null); return; }
    const box = target.element.getBoundingClientRect();
    setTip({ label: target.label, top: box.top + box.height / 2 - rail.getBoundingClientRect().top });
  }, []);

  return (
    <div className="min-h-screen lg:flex lg:gap-1">
      {/* Phone header. Hidden once the rail is permanently visible. */}
      <header className="print-hidden lg:hidden sticky top-3 z-30 mx-3 mt-3 flex items-center gap-2 pl-4 pr-2 h-16 sidebar-surface">
        <Logo href={brandHref} sub={roleLabel} />
        <ThemeButton className="ml-auto" />
        <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="w-11 h-11 rounded-full flex items-center justify-center">
          <List size={22} weight="bold" />
        </button>
      </header>

      {open && <div onClick={() => setOpen(false)} className="scrim lg:hidden fixed inset-0 z-40" aria-hidden="true" />}

      <aside
        ref={asideRef}
        className={[
          "rail sidebar-surface flex flex-col w-[18rem] flex-shrink-0",
          // Phone: a drawer that slides in from the left, above the overlay.
          "fixed inset-y-3 left-3 z-50 transition-[transform,visibility] duration-300",
          open ? "translate-x-0 visible" : "-translate-x-[115%] invisible",
          // Desktop: floats clear of the edges and stays in view.
          "lg:sticky lg:inset-auto lg:top-4 lg:h-[calc(100dvh-2rem)] lg:my-4 lg:ml-4 lg:translate-x-0 lg:visible lg:z-20",
        ].join(" ")}
        aria-label="Main navigation"
      >
        <button
          onClick={toggleRail}
          aria-label={collapsed ? "Expand menu" : "Collapse menu"} aria-expanded={!collapsed}
          className="popover hidden lg:flex absolute top-7 -right-3.5 w-7 h-7 rounded-full items-center justify-center z-10"
        >
          {collapsed ? <CaretRight size={13} weight="bold" /> : <CaretLeft size={13} weight="bold" />}
        </button>

        <div className="px-3.5 pt-5 pb-3 flex items-center justify-between gap-2 overflow-hidden">
          <Logo href={brandHref} sub={roleLabel} />
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center">
            <X size={18} weight="bold" />
          </button>
        </div>

        <div className="px-3.5 pb-2">
          <button
            onClick={() => { setOpen(false); setPalette(true); }}
            onMouseEnter={(e) => point({ label: "Search", element: e.currentTarget })} onMouseLeave={() => point(null)}
            aria-label="Search pages"
            className="w-full h-11 px-3 rounded-full border flex items-center gap-3 text-[15px] overflow-hidden"
            style={{ borderColor: "var(--border)", background: "var(--card-secondary)", color: "var(--foreground-secondary)" }}
          >
            <MagnifyingGlass size={18} weight="bold" className="flex-shrink-0" />
            <span className="rail-text flex-1 text-left">Search</span>
            <kbd className="rail-text hidden lg:block font-sans text-[12px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "var(--card-secondary)" }}>Ctrl K</kbd>
          </button>
        </div>

        <SidebarNav items={navItems} onPoint={point} />

        <div className="mx-3.5 py-2.5 border-t" style={{ borderColor: "var(--border)" }}>
          <NightSwitch />
          <SignOutButton />
          <div className="flex items-center gap-3 px-1 pt-2 pb-1.5 overflow-hidden" title={`${userName}, ${userEmail}`}>
            <Avatar name={userName || userEmail} size={36} />
            <div className="rail-text">
              <p className="text-[15px] font-semibold truncate max-w-[11.5rem]">{userName || "Account"}</p>
              <p className="text-[13px] truncate max-w-[11.5rem]" style={{ color: "var(--foreground-muted)" }}>{userEmail}</p>
            </div>
          </div>
        </div>

        {/* Outside the scrolling list, which would clip it. */}
        {tip && (
          <span
            className="rail-tip popover hidden lg:block absolute left-full ml-3 px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap pointer-events-none -translate-y-1/2"
            style={{ top: tip.top }} aria-hidden="true"
          >
            {tip.label}
          </span>
        )}
      </aside>

      {/* min-w-0 stops a wide child (a table, a long word) forcing the whole
          page to scroll sideways instead of scrolling inside its own box. */}
      <main className="flex-1 min-w-0">{children}</main>

      <CommandPalette items={navItems} open={palette} onClose={closePalette} />
    </div>
  );
}
