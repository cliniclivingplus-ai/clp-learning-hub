"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { List, X, CaretDown } from "@phosphor-icons/react";
import Logo from "./Logo";
import Avatar from "./Avatar";
import SignOutButton from "@/components/SignOutButton";

export type HeaderUser = { name: string; email: string; role: string } | null;

const homeFor = (role: string) =>
  role === "admin" ? "/admin" : role === "instructor" ? "/instructor" : "/my-learning";

/**
 * The top bar for visitors and learners. Both see the same bar, so moving from
 * the catalog into a course never feels like changing apps.
 */
export default function SiteHeader({ user }: { user: HeaderUser }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMenu(false); setAccount(false); }, [pathname]);

  useEffect(() => {
    if (!menu && !account) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setAccount(false); } };
    const onDown = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccount(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onDown); };
  }, [menu, account]);

  const isLearner = user !== null && user.role !== "admin" && user.role !== "instructor";
  const profileHref = !user || isLearner ? "/profile" : `${homeFor(user.role)}/profile`;

  const links = isLearner
    ? [
        { href: "/my-learning", label: "My learning" },
        { href: "/courses", label: "Courses" },
        { href: "/certificates", label: "Certificates" },
      ]
    : [
        ...(user ? [{ href: homeFor(user.role), label: "Dashboard" }] : []),
        { href: "/courses", label: "Courses" },
        { href: "/about", label: "About" },
      ];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ||
    (href === "/my-learning" && pathname.startsWith("/learn/"));

  return (
    <header
      className="print-hidden sticky top-0 z-40 border-b-2"
      style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
        <Logo href={user ? homeFor(user.role) : "/"} />

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {links.map((l) => (
            <Link
              key={l.href} href={l.href} data-active={isActive(l.href)}
              aria-current={isActive(l.href) ? "page" : undefined}
              className="tab-link text-[15px]"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <div className="relative hidden md:block" ref={accountRef}>
              <button
                onClick={() => setAccount((v) => !v)}
                aria-expanded={account} aria-label="Account menu"
                className="flex items-center gap-2 p-1.5 rounded-lg"
              >
                <Avatar name={user.name || user.email} size={36} />
                <span className="text-[15px] font-bold max-w-[16ch] truncate">{user.name || user.email}</span>
                <CaretDown size={12} weight="bold" />
              </button>
              {account && (
                <div className="card absolute right-0 top-full mt-2 w-60 p-2" style={{ boxShadow: "var(--shadow-lg)" }}>
                  <p className="px-3 py-2 text-[13px] truncate" style={{ color: "var(--foreground-muted)" }}>{user.email}</p>
                  <Link href={profileHref} className="block px-3 py-2 rounded-lg text-[15px] hover:bg-card-secondary">
                    Profile and settings
                  </Link>
                  <SignOutButton />
                </div>
              )}
            </div>
          ) : (
            <Link href="/login" className="primary-gradient px-5 py-2 mb-1 rounded-xl text-[15px] font-bold">Sign in</Link>
          )}
          <button
            onClick={() => setMenu((v) => !v)}
            aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu}
            className="md:hidden p-2 -mr-2 rounded-lg"
          >
            {menu ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
          </button>
        </div>
      </div>

      {menu && (
        <nav className="md:hidden border-t px-4 py-3" style={{ borderColor: "var(--border)" }} aria-label="Mobile navigation">
          {links.map((l) => (
            <Link
              key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
              className="block px-3 py-3 rounded-lg text-lg font-bold"
              style={isActive(l.href) ? { background: "var(--primary-light)", color: "var(--primary)" } : undefined}
            >
              {l.label}
            </Link>
          ))}
          {user && (
            <>
              <Link href={profileHref} className="block px-3 py-3 rounded-lg text-lg font-bold">Profile and settings</Link>
              <SignOutButton />
            </>
          )}
        </nav>
      )}
    </header>
  );
}
