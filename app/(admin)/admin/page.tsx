import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BookOpen, Users, ClipboardText, GraduationCap, Plus, PencilLine, CaretRight, ChartLineUp } from "@phosphor-icons/react/ssr";
import { accentFor } from "@/lib/categoryColor";
import StatCard from "@/components/StatCard";
import AvatarFan from "@/components/ui/AvatarFan";
import Avatar from "@/components/ui/Avatar";
import PageHeader from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Admin dashboard" };

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const [
    { count: publishedCourses }, { count: totalPatients }, { count: activeEnrollments },
    { data: requests, count: pendingRequests }, { count: ungraded }, { data: courses },
  ] = await Promise.all([
    supabase.from("courses").select("*", { count: "exact", head: true }).eq("published", true),
    supabase.from("patients").select("*", { count: "exact", head: true }).eq("role", "patient"),
    supabase.from("enrollments").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("enrollment_requests")
      .select("id, requested_at, patients!enrollment_requests_patient_id_fkey (name, email), courses (title)", { count: "exact" })
      .eq("status", "requested").order("requested_at", { ascending: true }).limit(5),
    supabase.from("assignment_submissions").select("*", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("courses").select("id, title, category, published, enrollments (status)").order("created_at", { ascending: false }),
  ]);

  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("patients").select("name").eq("auth_user_id", user?.id ?? "").maybeSingle();
  const hello = me?.name ? `Hello, ${me.name}` : "Hello";
  const pending = pendingRequests ?? 0;
  const toGrade = ungraded ?? 0;
  const popularity = ((courses as any[]) || [])
    .map((c) => ({
      id: c.id, title: c.title, category: c.category, published: c.published,
      active: (c.enrollments || []).filter((e: any) => e.status === "active").length,
      done: (c.enrollments || []).filter((e: any) => e.status === "completed").length,
    }))
    .sort((a, b) => b.active + b.done - (a.active + a.done))
    .slice(0, 5);
  const busiest = Math.max(1, ...popularity.map((c) => c.active + c.done));

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <PageHeader
        title={hello}
        description={
          pending + toGrade > 0
            ? `Waiting for you: ${pending} enrollment request${pending !== 1 ? "s" : ""} and ${toGrade} assignment${toGrade !== 1 ? "s" : ""} to grade.`
            : "Nothing is waiting for you right now."
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <ButtonLink href="/admin/analytics" variant="secondary" icon={<ChartLineUp size={16} weight="bold" />}>Learner Progress</ButtonLink>
            <ButtonLink href="/admin/courses/new" icon={<Plus size={16} weight="bold" />}>Create course</ButtonLink>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 stagger">
        <StatCard label="Enrollment requests" value={pending} icon={<ClipboardText size={26} weight="fill" />} accent="rose" highlight={pending > 0} />
        <StatCard label="Active enrollments" value={activeEnrollments ?? 0} icon={<GraduationCap size={26} weight="fill" />} accent="blue" />
        <StatCard label="Learners" value={totalPatients ?? 0} icon={<Users size={26} weight="fill" />} accent="teal" />
        <StatCard label="Published courses" value={publishedCourses ?? 0} icon={<BookOpen size={26} weight="fill" />} accent="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="card overflow-hidden">
          <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl">Oldest requests</h2>
            {pending > 1 && <span className="ml-auto hidden xl:block"><AvatarFan names={((requests as any[]) || []).map((r) => r.patients?.name || r.patients?.email || "Learner")} size={30} /></span>}
            <Link href="/admin/enrollments" className="text-[15px] font-bold whitespace-nowrap" style={{ color: "var(--primary)" }}>Review all</Link>
          </div>
          {((requests as any[]) || []).map((r) => (
            <Link key={r.id} href="/admin/enrollments" className="flex items-center gap-4 px-6 py-3 border-t hover:bg-card-secondary" style={{ borderColor: "var(--border-light)" }}>
              <Avatar name={r.patients?.name || r.patients?.email || "Learner"} size={38} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{r.patients?.name || r.patients?.email || "Learner"}</span>
                <span className="block text-[15px] truncate" style={{ color: "var(--foreground-secondary)" }}>{r.courses?.title}</span>
              </span>
              <span className="text-[15px] flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>{formatDate(r.requested_at)}</span>
            </Link>
          ))}
          {pending === 0 && (
            <p className="px-5 py-5 text-[15px] border-t" style={{ borderColor: "var(--border-light)", color: "var(--foreground-secondary)" }}>
              No open requests. New ones appear here when a learner asks to join a course.
            </p>
          )}
          <Link href="/admin/assignments" className="flex items-center gap-3 px-6 py-4 border-t text-[15px] font-semibold hover:bg-card-secondary" style={{ borderColor: "var(--border)" }}>
            <PencilLine size={18} /> {toGrade} assignment{toGrade !== 1 ? "s" : ""} to grade
            <CaretRight size={14} weight="bold" className="ml-auto" />
          </Link>
        </section>

        <section className="card overflow-hidden">
          <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl">Learners by course</h2>
            <Link href="/admin/courses" className="text-[15px] font-bold" style={{ color: "var(--primary)" }}>All courses</Link>
          </div>
          {popularity.map((c) => (
            <Link key={c.id} href={`/admin/courses/${c.id}`} title={c.title} className="block px-6 py-3 border-t hover:bg-card-secondary" style={{ borderColor: "var(--border-light)" }}>
              <span className="block font-bold text-[15px] truncate">
                {!c.published && <span style={{ color: "var(--warning)" }}>Draft: </span>}{c.title}
              </span>
              <span className="mt-1 flex items-center gap-3">
                <span className="flex flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--card-secondary)" }} aria-hidden="true">
                  <span style={{ width: `${(c.done / busiest) * 100}%`, background: `var(--deep-${accentFor(c.category)})` }} />
                  <span style={{ width: `${(c.active / busiest) * 100}%`, background: `var(--pop-${accentFor(c.category)})` }} />
                </span>
                <span className="w-32 text-right flex-shrink-0 text-[13px]" style={{ color: "var(--foreground-secondary)" }}>
                  {c.active} active, {c.done} finished
                </span>
              </span>
            </Link>
          ))}
          {popularity.length === 0 && (
            <p className="px-5 py-5 text-[15px] border-t" style={{ borderColor: "var(--border-light)", color: "var(--foreground-secondary)" }}>
              No courses yet. Create one to get started.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
