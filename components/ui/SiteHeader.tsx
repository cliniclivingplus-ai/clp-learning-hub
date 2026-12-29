"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, CaretDown, Certificate, GraduationCap, House, Info, SignIn, SquaresFour, UserCircle } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import Logo from "./Logo";
import Avatar from "./Avatar";
import SignOutButton from "@/components/SignOutButton";
import { ThemeButton } from "@/components/ThemeToggle";

export type HeaderUser = { name: string; email: string; role: string } | null;

type NavLink = { href: string; label: string; icon: Icon };

const homeFor = (role: string) =>
  role === "admin" ? "/admin" : role === "instructor" ? "/instructor" : "/my-learning";

/**
 * Navigation for visitors and learners. Both see the same bar, so moving from
 * the catalog into a course never feels like changing apps.
 *
 * On a computer it is one floating glass bar. On a phone the places move to a
 * dock within reach of the thumb, where the current one spells out its name.
 */
export default function SiteHeader({ user }: { user: HeaderUser }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [account, setAccount] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setAccount(false); }, [pathname]);

  useEffect(() => {
    if (!account) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAccount(false); };
    const onDown = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccount(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onDown); };
  }, [account]);

  const isLearner = user !== null && user.role !== "admin" && user.role !== "instructor";
  const profileHref = !user || isLearner ? "/profile" : `${homeFor(user.role)}/profile`;

  const links: NavLink[] = isLearner
    ? [
        { href: "/my-learning", label: "My learning", icon: GraduationCap },
        { href: "/courses", label: "Courses", icon: BookOpen },
        { href: "/certificates", label: "Certificates", icon: Certificate },
      ]
    : [
        user
          ? { href: homeFor(user.role), label: "Dashboard", icon: SquaresFour }
          : { href: "/", label: "Home", icon: House },
        { href: "/courses", label: "Courses", icon: BookOpen },
        { href: "/about", label: "About", icon: Info },
      ];
  const dock: NavLink[] = [
    ...links,
    user ? { href: profileHref, label: "Profile", icon: UserCircle } : { href: "/login", label: "Sign in", icon: SignIn },
  ];

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ||
    (href === "/my-learning" && pathname.startsWith("/learn/"));

  const glide = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 34 };

  return (
    <>
      <header className="print-hidden sticky top-3 z-40 mt-3">
        <div className="page-width">
          <div className="glass h-16 rounded-full pl-4 pr-3 flex items-center gap-4" style={{ color: "var(--foreground)" }}>
            <Logo href={user ? homeFor(user.role) : "/"} />

            <nav className="hidden md:flex items-center gap-0.5 mx-auto" aria-label="Main navigation">
              {links.map((l) => {
                const active = isActive(l.href);
                return (
                  <Link key={l.href} href={l.href} data-active={active} aria-current={active ? "page" : undefined} className="tab-link text-[15px]">
                    {active && <motion.span layoutId="bar-lens" className="lens absolute inset-0" transition={glide} />}
                    <span className="relative">{l.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="ml-auto md:ml-0 flex items-center gap-1.5">
              <ThemeButton />
              {user ? (
                <div className="relative" ref={accountRef}>
                  <button
                    onClick={() => setAccount((v) => !v)}
                    aria-expanded={account} aria-label="Account menu"
                    className="flex items-center gap-2 p-1 md:pr-3 rounded-full hover:bg-card-secondary"
                  >
                    <Avatar name={user.name || user.email} size={36} />
                    <span className="hidden md:block text-[15px] font-semibold max-w-[14ch] truncate">{user.name || user.email}</span>
                    <CaretDown size={12} weight="bold" className="hidden md:block" />
                  </button>
                  {account && (
                    <div className="card popover rise absolute right-0 top-full mt-4 w-64 p-2.5">
                      <p className="px-3 pt-1.5 pb-2.5 text-[13px] truncate" style={{ color: "var(--foreground-muted)" }}>{user.email}</p>
                      <Link href={profileHref} className="nav-item h-11 px-3 flex items-center gap-3 text-[15px] font-semibold">
                        <UserCircle size={20} weight="bold" /> Profile and settings
                      </Link>
                      <SignOutButton />
                    </div>
                  )}
                </div>
              ) : (
                <Link href="/login" className="primary-gradient h-10 px-5 rounded-full text-[15px] inline-flex items-center">Sign in</Link>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav
        className="glass print-hidden md:hidden fixed z-40 inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] h-[4.25rem] px-2 rounded-full flex items-center justify-between"
        style={{ color: "var(--foreground)" }}
        aria-label="Main navigation"
      >
        {dock.map((l) => {
          const active = isActive(l.href);
          return (
            <Link
              key={l.href} href={l.href} aria-current={active ? "page" : undefined} aria-label={l.label}
              className="relative h-[3.25rem] min-w-[3.25rem] px-4 rounded-full flex items-center justify-center gap-2"
              style={{ color: active ? "var(--primary)" : "var(--foreground-secondary)" }}
            >
              {active && <motion.span layoutId="dock-lens" className="lens absolute inset-0" transition={glide} />}
              <l.icon size={23} weight={active ? "fill" : "bold"} className="relative flex-shrink-0" />
              {active && (
                <motion.span
                  className="relative text-[15px] font-semibold whitespace-nowrap overflow-hidden"
                  initial={reduce ? false : { width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} transition={glide}
                >
                  {l.label}
                </motion.span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
