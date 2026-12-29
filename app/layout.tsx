import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import Feedback from "@/components/ui/Feedback";
import "./globals.css";

const appFont = Instrument_Sans({ subsets: ["latin"], variable: "--font-app", display: "swap" });

export const metadata: Metadata = {
  title: { default: "CLP Learning Hub", template: "%s | CLP Learning Hub" },
  description: "Course-based education from the Clinic Living Plus care team.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lp-learning-hub.vercel.app"),
  verification: {
    google: "LOvSFDKxXPfsndic_jnpOIsXzphxgnGrMP8qA7CNVm4",
  },
};

// Runs before first paint so a saved theme and a collapsed staff rail are
// applied without the page flashing the wrong one. "system" stores nothing and
// lets the CSS media query decide.
const THEME_SCRIPT = `
(function () {
  var root = document.documentElement;
  try {
    var t = localStorage.getItem("clp-theme");
    if (t !== "system") root.classList.add(t === "dark" ? "dark" : "light");
    if (localStorage.getItem("clp-rail") === "collapsed") root.dataset.rail = "collapsed";
  } catch (e) { root.classList.add("light"); }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={appFont.variable} suppressHydrationWarning>
      <head>
        {/* A raw tag on purpose: next/script queues this until its own runtime
            loads, which is after first paint, so the wrong theme flashed. */}
        <script id="theme-init" dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Feedback />
      </body>
    </html>
  );
}
