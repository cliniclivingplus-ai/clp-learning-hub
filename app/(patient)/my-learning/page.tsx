import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { BookOpen, ArrowRight, PlayCircle, Trophy } from "@phosphor-icons/react/ssr";
import CourseCover from "@/components/CourseCover";
import ProgressBar from "@/components/ui/ProgressBar";
import ProgressRing from "@/components/ui/ProgressRing";
import Odometer from "@/components/motion/Odometer";
import DrawCheck from "@/components/motion/DrawCheck";
import EmptyState from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import { getModuleDripStatus } from "@/lib/drip";
import { accentFor, worldStyle } from "@/lib/categoryColor";

export const metadata = { title: "My learning" };

type Row = {
  id: string; slug?: string; title: string; category: string | null; thumbnail: string | null;
  completed: number; total: number; pct: number; isDone: boolean;
  next: { slug: string; title: string; moduleTitle: string } | null;
};

/** Flattens an enrollment into what the page shows, including where to resume. */
function toRow(enrollment: any): Row {
  const course = enrollment.courses;
  const isDone = enrollment.status === "completed";
  const doneIds = new Set(
    ((enrollment.lesson_progress as any[]) || []).filter((p) => p.completed).map((p) => p.lesson_id)
  );
  // Total comes from the course itself: lesson_progress rows only exist once a
  // lesson has been started, so counting them would show "0 of 0".
  let completed = 0, total = 0;
  let next: Row["next"] = null;
  const modules = [...((course?.modules as any[]) || [])].sort((a, b) => a.order - b.order);
  for (const mod of modules) {
    const locked = getModuleDripStatus(mod.drip_days, enrollment.enrolled_at, isDone).locked;
    for (const lesson of [...(mod.lessons || [])].sort((a: any, b: any) => a.order - b.order)) {
      total += 1;
      if (doneIds.has(lesson.id)) completed += 1;
      else if (!next && !locked) next = { slug: lesson.slug, title: lesson.title, moduleTitle: mod.title };
    }
  }
  return {
    id: enrollment.id, slug: course?.slug, title: course?.title ?? "Course",
    category: course?.category ?? null, thumbnail: course?.thumbnail_url ?? null,
    completed, total, pct: total > 0 ? Math.round((completed / total) * 100) : 0, isDone, next,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The last seven days, oldest first, with how many lessons were finished on each. */
function lastSevenDays(enrollments: any[]) {
  const perDay = new Map<string, number>();
  for (const e of enrollments) {
    for (const p of (e.lesson_progress as any[]) || []) {
      if (!p.completed || !p.completed_at) continue;
      const key = dayKey(new Date(p.completed_at));
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }
  }
  const now = Date.now();
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now - (6 - i) * DAY_MS);
    return {
      key: dayKey(date),
      label: date.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }),
      lessons: perDay.get(dayKey(date)) ?? 0,
      isToday: i === 6,
    };
  });
}

function CourseTile({ row }: { row: Row }) {
  const body = (
    <>
      <CourseCover title={row.title} category={row.category} thumbnailUrl={row.thumbnail} className="rounded-[18px]" />
      <div className="px-3 pt-4 pb-3 flex flex-col flex-1">
        <h3 className="display text-lg leading-snug mb-4">{row.title}</h3>
        <div className="mt-auto">
          <ProgressBar pct={row.pct} label={`Progress in ${row.title}`} />
          <div className="flex items-center justify-between mt-2.5 text-[13px]">
            <span style={{ color: "var(--foreground-muted)" }}>{row.completed} of {row.total} lessons</span>
            <span className="font-extrabold" style={{ color: "var(--world-text)" }}>
              {row.isDone ? "Review" : row.pct > 0 ? "Continue" : "Start"}
            </span>
          </div>
        </div>
      </div>
    </>
  );
  return row.slug
    ? <Link href={`/learn/${row.slug}`} className="card card-hover p-2.5 flex flex-col" style={worldStyle(accentFor(row.category))}>{body}</Link>
    : <div className="card p-2.5 flex flex-col">{body}</div>;
}

export default async function MyLearningPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: patient } = await supabase
    .from("patients").select("id, name, access_type").eq("auth_user_id", user!.id).single();

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select(`id, status, enrolled_at,
             courses (slug, title, category, thumbnail_url,
               modules (id, title, order, drip_days, lessons!lessons_module_id_fkey (id, title, slug, order))),
             lesson_progress (lesson_id, completed, completed_at)`)
    .eq("patient_id", patient?.id)
    .in("status", ["active", "completed"])
    .order("enrolled_at", { ascending: false });

  const rows = ((enrollments as any[]) || []).map(toRow);
  const inProgress = rows.filter((r) => !r.isDone);
  const finished = rows.filter((r) => r.isDone);
  const firstName = patient?.name ? patient.name.split(" ")[0] : null;
  const allAccess = patient?.access_type === "all_access";

  // The course to resume: one already under way beats one never opened.
  const resume = inProgress.find((r) => r.completed > 0 && r.next) ?? inProgress.find((r) => r.next) ?? null;
  const week = lastSevenDays((enrollments as any[]) || []);
  const weekTotal = week.reduce((sum, d) => sum + d.lessons, 0);
  const lessonsDone = rows.reduce((sum, r) => sum + r.completed, 0);
  const others = inProgress.filter((r) => r !== resume);

  return (
    <div className="page-width pt-10 pb-14">
      <h1 className="text-3xl md:text-[2.75rem] mb-7">
        {firstName ? `Hi ${firstName}, ready to learn?` : "Ready to learn?"}
      </h1>

      {rows.length === 0 && (
        <EmptyState
          icon={<BookOpen size={22} weight="fill" />}
          title="You have no courses yet"
          description={allAccess
            ? "Your account can open every course. Pick one to begin."
            : "Browse the courses and request the one you need. Your care team reviews each request."}
          action={<ButtonLink href="/courses" iconRight={<ArrowRight size={14} weight="bold" />}>Browse courses</ButtonLink>}
        />
      )}

      {rows.length > 0 && (
        <div className={`grid gap-5 mb-12 items-stretch ${resume?.next ? "lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]" : ""}`}>
          {resume?.next && (
            <section
              className="world-surface rise rounded-[26px] overflow-hidden p-6 sm:p-9 min-h-[21rem] flex flex-col justify-between gap-8"
              style={worldStyle(accentFor(resume.category))}
            >
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium" style={{ color: "var(--on-ink-muted)" }}>{resume.title}</p>
                  <h2 className="text-2xl sm:text-[2.25rem] mt-2 leading-[1.12] max-w-[20ch]">{resume.next.title}</h2>
                </div>
                <ProgressRing pct={resume.pct} label={`Progress in ${resume.title}`} size={96} stroke={9} onInk>
                  <span className="display text-xl leading-none"><Odometer value={`${resume.pct}%`} /></span>
                </ProgressRing>
              </div>
              <div className="flex items-center gap-x-6 gap-y-4 flex-wrap">
                <Link href={`/learn/${resume.slug}/${resume.next.slug}`} className="btn-highlight inline-flex items-center gap-2 h-[3.25rem] pl-4 pr-6 rounded-full text-base">
                  <PlayCircle size={26} weight="fill" /> {resume.completed > 0 ? "Keep going" : "Start lesson"}
                </Link>
                <Link href={`/learn/${resume.slug}`} className="text-[15px] font-semibold hover:underline">See all lessons</Link>
                <span className="text-[15px] sm:ml-auto" style={{ color: "var(--on-ink-muted)" }}>{resume.completed} of {resume.total} lessons done</span>
              </div>
            </section>
          )}

          <section className="card p-6 sm:p-7 flex flex-col justify-between gap-7" aria-label="Your last seven days">
            <div>
              <h2 className="flex items-end gap-3">
                <span className="text-6xl leading-none"><Odometer value={weekTotal} /></span>
                <span className="text-base leading-snug tracking-normal pb-0.5">lesson{weekTotal !== 1 ? "s" : ""}<br />this week</span>
              </h2>
              <ol className="flex justify-between gap-1 mt-6 max-w-md">
                {week.map((d) => (
                  <li key={d.key} className="flex flex-col items-center gap-2">
                    <span
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center"
                      style={d.lessons > 0
                        ? { background: "var(--primary)", color: "var(--on-primary)" }
                        : { background: "var(--card-secondary)", border: d.isToday ? "1.5px dashed var(--primary)" : undefined }}
                    >
                      {d.lessons > 0 && <DrawCheck size={19} />}
                      <span className="sr-only">{d.lessons} lessons</span>
                    </span>
                    <span className="text-[13px] font-medium" style={{ color: d.isToday ? "var(--primary)" : "var(--foreground-muted)" }}>
                      {d.isToday ? "Today" : d.label}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <dl className="grid grid-cols-2 gap-4 pt-5 border-t" style={{ borderColor: "var(--border-light)" }}>
              {[
                { label: "Lessons done", value: lessonsDone, hue: "blue", icon: PlayCircle },
                { label: "Courses finished", value: finished.length, hue: "rose", icon: Trophy },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse">
                  <dt className="text-[13px] mt-1.5" style={{ color: "var(--foreground-secondary)" }}>{stat.label}</dt>
                  <dd className="display text-[1.75rem] leading-none flex items-center gap-2">
                    <stat.icon size={22} weight="fill" aria-hidden="true" style={{ color: `var(--accent-${stat.hue})` }} />
                    <Odometer value={stat.value} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      {others.length > 0 && (
        <section className="mb-10">
          <h2 className="text-2xl mb-5">{resume ? "Your other courses" : "Your courses"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {others.map((r) => <CourseTile key={r.id} row={r} />)}
          </div>
        </section>
      )}

      {finished.length > 0 && (
        <section className="mb-10">
          <div className="flex items-end justify-between gap-4 mb-5 flex-wrap">
            <h2 className="text-2xl">Completed</h2>
            <Link href="/certificates" className="font-extrabold" style={{ color: "var(--primary)" }}>View certificates</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {finished.map((r) => <CourseTile key={r.id} row={r} />)}
          </div>
        </section>
      )}

      {rows.length > 0 && (
        <Link href="/courses" className="inline-flex items-center gap-1.5 font-bold" style={{ color: "var(--primary)" }}>
          Find another course <ArrowRight size={15} weight="bold" />
        </Link>
      )}
    </div>
  );
}
