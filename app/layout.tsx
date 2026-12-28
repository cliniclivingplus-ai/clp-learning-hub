import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const appFont = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-app", display: "swap" });

export const metadata: Metadata = {
  title: { default: "CLP Learning Hub", template: "%s | CLP Learning Hub" },
  description: "Course-based education from the Clinic Living Plus care team.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lp-learning-hub.vercel.app"),
  verification: {
    google: "LOvSFDKxXPfsndic_jnpOIsXzphxgnGrMP8qA7CNVm4",
  },
};

// Runs before first paint so a saved theme is applied without the page flashing
// the wrong one. "system" stores nothing and lets the CSS media query decide.
const THEME_SCRIPT = `
(function () {
  try {
    var t = localStorage.getItem("clp-theme");
    if (t !== "system") document.documentElement.classList.add(t === "dark" ? "dark" : "light");
  } catch (e) { document.documentElement.classList.add("light"); }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={appFont.variable} suppressHydrationWarning>
      <head>
        {/* next/script rather than a raw tag: React 19 warns that scripts
            rendered inside a component are not executed on the client. */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
      </head>
      <body>{children}</body>
    </html>
  );
}
