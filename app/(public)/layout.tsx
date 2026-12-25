import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SiteHeader, { type HeaderUser } from "@/components/ui/SiteHeader";
import Logo from "@/components/ui/Logo";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let headerUser: HeaderUser = null;
  if (user) {
    const { data } = await supabase
      .from("patients").select("name, email, role").eq("auth_user_id", user.id).single();
    if (data) headerUser = { name: data.name || "", email: data.email || "", role: data.role };
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <SiteHeader user={headerUser} />
      <main className="flex-1">{children}</main>
      <footer className="print-hidden border-t" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <Logo href="/" sub="Clinic Living Plus" />
          <nav className="flex gap-6 text-[15px]" style={{ color: "var(--foreground-secondary)" }} aria-label="Footer">
            <Link href="/courses" className="hover:underline">Courses</Link>
            <Link href="/about" className="hover:underline">About</Link>
            {!headerUser && <Link href="/login" className="hover:underline">Sign in</Link>}
          </nav>
          <p className="text-[15px]" style={{ color: "var(--foreground-muted)" }}>
            © {new Date().getFullYear()} Clinic Living Plus
          </p>
        </div>
      </footer>
    </div>
  );
}
