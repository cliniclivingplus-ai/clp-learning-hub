import { createClient } from "@/lib/supabase/server";
import { getActor, isStaff } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, PencilSimple, PlayCircle, VideoCameraSlash } from "@phosphor-icons/react/ssr";
import { accentAt, worldStyle } from "@/lib/categoryColor";
import ProgressBar from "@/components/ui/ProgressBar";
import TrainingPlayer from "@/components/TrainingPlayer";
import { buildBunnyEmbedUrl } from "@/lib/bunnyStream";

export const metadata = { title: "Staff Training" };

export default async function TrainingLessonPage({
  params, basePathOverride,
}: {
  params: Promise<{ lessonId: string }>;
  basePathOverride?: "/admin" | "/instructor";
}) {
  const { lessonId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (!isStaff(actor)) redirect("/my-learning");

  const basePath = basePathOverride ?? "/admin";
  const supabase = await createClient();

  // Every lesson across every module, in the order it should be watched, so
  // Previous/Next can walk the whole training programme rather than staying
  // inside one module.
  const withBunny = await supabase
    .from("training_modules")
    .select("id, title, order, training_lessons(id, title, order, drive_file_id, bunny_video_id, notes)")
    .order("order");
  const modules = !withBunny.error
    ? withBunny.data
    : (await supabase
        .from("training_modules")
        .select("id, title, order, training_lessons(id, title, order, drive_file_id, notes)")
        .order("order")).data;

  const topics = ((modules as any[]) || []).map((m) => ({
    id: m.id as string,
    title: m.title as string,
    lessons: [...(m.training_lessons || [])].sort((a: any, b: any) => a.order - b.order) as any[],
  }));
  const allLessons = topics.flatMap((t) => t.lessons);

  const currentIndex = allLessons.findIndex((l) => l.id === lessonId);
  if (currentIndex === -1) notFound();

  const lesson = allLessons[currentIndex];
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;

  const topicIndex = topics.findIndex((t) => t.lessons.some((l) => l.id === lessonId));
  const topic = topics[topicIndex];
  const position = topic.lessons.findIndex((l) => l.id === lessonId) + 1;

  const { data: progress } = await supabase
    .from("training_progress")
    .select("lesson_id")
    .eq("patient_id", actor.id)
    .in("lesson_id", topic.lessons.map((l) => l.id));
  const watched = new Set((progress || []).map((p) => p.lesson_id));
  const pct = Math.round((watched.size / topic.lessons.length) * 100);

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto" style={worldStyle(accentAt(topicIndex))}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <Link href={`${basePath}/training`} className="inline-flex items-center gap-1.5 text-[15px] font-bold hover:underline" style={{ color: "var(--foreground-secondary)" }}>
          <ArrowLeft size={14} weight="bold" /> All training
        </Link>
        <Link
          href={`${basePath}/training/${lesson.id}/edit`}
          className="px-3 py-1.5 rounded-lg text-[13px] font-bold border inline-flex items-center gap-1.5"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <PencilSimple size={14} weight="bold" /> Edit lesson
        </Link>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
        <TrainingPlayer
          key={lesson.id}
          lessonId={lesson.id}
          title={lesson.title}
          context={`${topic.title}, lesson ${position} of ${topic.lessons.length}`}
          driveFileId={lesson.drive_file_id}
          bunnyEmbedUrl={lesson.bunny_video_id ? buildBunnyEmbedUrl(lesson.bunny_video_id) : null}
          notes={lesson.notes}
          isCompleted={watched.has(lesson.id)}
          prevLesson={prevLesson ? { id: prevLesson.id, title: prevLesson.title } : null}
          nextLesson={nextLesson ? { id: nextLesson.id, title: nextLesson.title } : null}
          basePath={basePath}
        />

        <aside className="card overflow-hidden min-w-0" aria-label={`Lessons in ${topic.title}`}>
          <div className="world-surface px-5 py-4">
            <h2 className="text-lg leading-snug">{topic.title}</h2>
            <ProgressBar pct={pct} label={`Watched in ${topic.title}`} onInk className="mt-3" />
            <p className="text-[13px] font-bold mt-2">{watched.size} of {topic.lessons.length} watched</p>
          </div>
          <ol>
            {topic.lessons.map((l) => {
              const current = l.id === lesson.id;
              const done = watched.has(l.id);
              const hasVideo = Boolean(l.bunny_video_id || l.drive_file_id);
              return (
                <li key={l.id} className="border-t first:border-t-0" style={{ borderColor: "var(--border-light)" }}>
                  <Link
                    href={`${basePath}/training/${l.id}`}
                    aria-current={current ? "page" : undefined}
                    className={`flex items-center gap-3 px-4 py-2.5 text-[15px] leading-snug ${current ? "font-extrabold" : "font-semibold hover:bg-card-secondary"}`}
                    style={current ? { background: "var(--tint)", color: "var(--world-text)" } : undefined}
                  >
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                      style={done || current
                        ? { background: "var(--deep)", color: "white" }
                        : hasVideo
                          ? { background: "var(--tint)", color: "var(--world-text)" }
                          : { background: "var(--card-secondary)", color: "var(--foreground-muted)" }}
                    >
                      {done ? <Check size={15} weight="bold" /> : hasVideo ? <PlayCircle size={18} weight="fill" /> : <VideoCameraSlash size={15} />}
                    </span>
                    <span className="min-w-0">
                      {l.title}
                      {done && <span className="sr-only"> (watched)</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
