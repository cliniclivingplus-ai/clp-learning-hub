import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AppShell from "@/components/ui/AppShell";
import { type NavItem } from "@/components/ui/SidebarNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: patient } = await supabase
    .from("patients").select("name, email, role").eq("auth_user_id", user.id).single();
  if (patient?.role !== "admin") redirect("/my-learning");

  // What is waiting for staff, shown on the rail.
  const [{ count: requests }, { count: toGrade }] = await Promise.all([
    supabase.from("enrollment_requests").select("*", { count: "exact", head: true }).eq("status", "requested"),
    supabase.from("assignment_submissions").select("*", { count: "exact", head: true }).eq("status", "submitted"),
  ]);

  const navItems: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" },
    { href: "/admin/courses", label: "Courses", icon: "courses", group: "Content" },
    { href: "/admin/guide", label: "Add a Course", icon: "guide" },
    { href: "/admin/enrollments", label: "Enrollments", icon: "enrollments", group: "Learners", badge: requests ?? 0 },
    { href: "/admin/analytics", label: "Learner Progress", icon: "analytics" },
    { href: "/admin/assignments", label: "Grading", icon: "grading", badge: toGrade ?? 0 },
    { href: "/admin/certificates", label: "Certificates", icon: "certificates" },
    { href: "/admin/patients", label: "People", icon: "people" },
    { href: "/admin/training", label: "Staff Training", icon: "training", group: "Team" },
    { href: "/admin/profile", label: "Profile", icon: "profile" },
  ];

  return (
    <AppShell
      brandHref="/admin"
      roleLabel="Admin"
      navItems={navItems}
      userName={patient?.name || "Admin"}
      userEmail={patient?.email || ""}
    >
      {children}
    </AppShell>
  );
}
