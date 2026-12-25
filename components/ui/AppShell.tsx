"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { List, X } from "@phosphor-icons/react";
import SidebarNav, { type NavItem } from "./SidebarNav";
import Logo from "./Logo";
import Avatar from "./Avatar";
import SignOutButton from "@/components/SignOutButton";
import AskClpAssistant from "@/components/AskClpAssistant";

type Props = {
  brandHref: string;
  roleLabel: string;
  navItems: NavItem[];
  userName: string;
  userEmail: string;
  children: React.ReactNode;
};

/**
 * The staff workspace: admins and instructors get a fixed sidebar. Learners use
 * SiteHeader instead.
 *
 * Below lg the sidebar becomes a drawer behind a header button, so the content
 * gets the full width of a phone.
 */
export default function AppShell({
  brandHref, roleLabel, navItems, userName, userEmail, children,
}: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Following a link inside the drawer should leave you on the new page, not
  // staring at the menu you tapped through.
  useEffect(() => { setOpen(false); }, [pathname]);

  // A drawer over the page must not let the page scroll behind it.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:flex" style={{ background: "var(--workspace)" }}>
      {/* Phone header. Hidden once the sidebar is permanently visible. */}
      <header className="print-hidden lg:hidden sticky top-0 z-30 flex items-center gap-3 px-4 h-16 sidebar-surface">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="-ml-2 p-2 rounded-lg"
        >
          <List size={22} weight="bold" />
        </button>
        <Logo href={brandHref} sub={roleLabel} />
      </header>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="lg:hidden fixed inset-0 z-40"
          style={{ background: "rgba(0, 0, 0, 0.55)" }}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          "sidebar-surface flex flex-col w-64 flex-shrink-0 h-dvh",
          // Phone: a drawer that slides in from the left, above the overlay.
          "fixed inset-y-0 left-0 z-50 transition-[transform,visibility] duration-200",
          open ? "translate-x-0 visible" : "-translate-x-full invisible",
          // Desktop: stays in view while the page scrolls.
          "lg:sticky lg:top-0 lg:translate-x-0 lg:visible lg:z-10 lg:transition-none",
        ].join(" ")}
        aria-label="Main navigation"
      >
        <div className="p-5 flex items-center justify-between gap-2">
          <Logo href={brandHref} sub={roleLabel} />
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="lg:hidden p-1.5 rounded-lg">
            <X size={18} weight="bold" />
          </button>
        </div>

        <SidebarNav items={navItems} />

        <div className="p-3 border-t" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3 px-3 py-2">
            <Avatar name={userName || userEmail} size={38} />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold truncate">{userName || "Account"}</p>
              <p className="text-[13px] truncate" style={{ color: "var(--foreground-muted)" }}>{userEmail}</p>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>

      {/* min-w-0 stops a wide child (a table, a long word) forcing the whole
          page to scroll sideways instead of scrolling inside its own box. */}
      {/* pb-20 keeps the last row clear of the Ask CLP AI button. */}
      <main className="flex-1 min-w-0 pb-20">{children}</main>
      <AskClpAssistant />
    </div>
  );
}
