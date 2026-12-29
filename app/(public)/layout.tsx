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
    // The bottom padding keeps the last line clear of the phone dock.
    <div className="min-h-screen flex flex-col pb-28 md:pb-6">
      <SiteHeader user={headerUser} />
      <main className="flex-1">{children}</main>
      <footer className="print-hidden page-width">
        <div className="card-flat px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <Logo href="/" />
          <nav className="flex gap-6 text-[15px] font-medium" style={{ color: "var(--foreground-secondary)" }} aria-label="Footer">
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
