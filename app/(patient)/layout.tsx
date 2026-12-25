import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/ui/SiteHeader";
import AskClpAssistant from "@/components/AskClpAssistant";

export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: patient } = await supabase
    .from("patients").select("name, email, role").eq("auth_user_id", user.id).single();
  if (patient?.role === "admin") redirect("/admin");
  if (patient?.role === "instructor") redirect("/instructor");

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader user={{ name: patient?.name || "Learner", email: patient?.email || "", role: "patient" }} />
      <main>{children}</main>
      <AskClpAssistant />
    </div>
  );
}
