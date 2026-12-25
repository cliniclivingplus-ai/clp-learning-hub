import Link from "next/link";
import { ArrowRight, Certificate, HandWaving, CaretDown, PlayCircle, SealCheck } from "@phosphor-icons/react/ssr";
import { createClient } from "@/lib/supabase/server";
import { getCurriculumCounts } from "@/lib/curriculumCounts";
import { accentFor } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import CourseCard from "@/components/CourseCard";
import Mosaic from "@/components/Mosaic";

const STEPS = [
  { title: "Ask to join", body: "Pick a course and send a request. There is nothing to pay.", icon: HandWaving, hue: "rose" },
  { title: "Get the green light", body: "Your CLP care team approves it and opens the course for you.", icon: SealCheck, hue: "teal" },
  { title: "Watch and try", body: "Short lessons, notes and quizzes. Your place is always saved.", icon: PlayCircle, hue: "blue" },
  { title: "Show it off", body: "Finish every lesson to earn a certificate anyone can verify.", icon: Certificate, hue: "amber" },
];

const FAQS = [
  { q: "Do I have to pay for courses?", a: "No. Courses are part of your care at Clinic Living Plus, and access is given by your care team." },
  { q: "How do I get an account?", a: "CLP staff create your account for you. Contact your care team if you have not received your sign-in details." },
  { q: "Can I go back to a course after I finish it?", a: "Yes. Completed courses stay open, so you can watch any lesson again." },
  { q: "Will I lose my place if I stop halfway?", a: "No. Your completed lessons are saved to your account, and you can continue from your learning page." },
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id, slug, title, description, category, thumbnail_url, avg_rating, review_count")
    .eq("published", true)
    .order("created_at", { ascending: false });
  const all = (data as any[]) || [];
  const courses = all.slice(0, 6);
  const counts = await getCurriculumCounts(supabase, courses.map((c) => c.id));
  const categories = Array.from(new Set(all.map((c) => c.category).filter(Boolean))).sort() as string[];

  return (
    <div>
      <section className="ink-surface overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 items-center">
          <div>
            <h1 className="text-5xl sm:text-7xl leading-[0.98]">Get good at feeling good</h1>
            <p className="text-xl leading-relaxed max-w-[44ch] mt-6" style={{ color: "var(--on-ink-muted)" }}>
              Bite-size video courses from the Clinic Living Plus care team. Learn how food, hormones
              and habits work, then put it into practice.
            </p>
            <div className="flex items-center gap-4 flex-wrap mt-9">
              <Link href="/courses" className="btn-highlight inline-flex items-center gap-2 px-7 py-4 rounded-2xl text-lg">
                Find a course <ArrowRight size={20} weight="bold" />
              </Link>
              <a href="#how-it-works" className="px-5 py-4 rounded-2xl font-extrabold text-lg hover:underline">How it works</a>
            </div>
          </div>
          <Mosaic className="w-full max-w-[34rem] lg:ml-auto" />
        </div>
      </section>

      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 md:pt-20">
          <h2 className="text-3xl md:text-5xl mb-8">What do you want to work on?</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.map((category) => {
              const hue = accentFor(category);
              const TopicIcon = categoryIcon(category);
              return (
                <Link
                  key={category}
                  href={`/courses?category=${encodeURIComponent(category)}`}
                  className="relative overflow-hidden rounded-[22px] p-5 h-40 flex items-end text-white transition-transform hover:-translate-y-1.5"
                  style={{ background: `var(--deep-${hue})` }}
                >
                  <span className="absolute -right-6 -top-6 w-28 h-28 rounded-full" style={{ background: `var(--pop-${hue})` }} aria-hidden="true" />
                  <TopicIcon size={42} weight="fill" className="absolute right-4 top-4" aria-hidden="true" />
                  <span className="display text-xl leading-tight relative">{category}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {courses.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
          <div className="flex items-end justify-between gap-6 flex-wrap mb-8">
            <h2 className="text-3xl md:text-5xl">Fresh from the clinic</h2>
            <Link href="/courses" className="inline-flex items-center gap-1.5 font-extrabold text-lg" style={{ color: "var(--primary)" }}>
              See all courses <ArrowRight size={18} weight="bold" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => {
              const tally = counts.get(course.id);
              return <CourseCard key={course.id} course={course} modules={tally?.modules ?? 0} lessons={tally?.lessons ?? 0} />;
            })}
          </div>
        </section>
      )}

      <section id="how-it-works" className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 pb-16 md:pb-20">
        <h2 className="text-3xl md:text-5xl mb-8">How it works</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-[28px] overflow-hidden">
          {STEPS.map((step, i) => {
            const StepIcon = step.icon;
            return (
              <li key={step.title} className="p-7 text-white flex flex-col" style={{ background: `var(--deep-${step.hue})` }}>
                <span className="w-16 h-16 rounded-2xl flex items-center justify-center mb-8" style={{ background: `var(--pop-${step.hue})` }}>
                  <StepIcon size={36} weight="fill" />
                </span>
                <h3 className="display text-2xl mb-2">{i + 1}. {step.title}</h3>
                <p className="text-[17px] leading-relaxed">{step.body}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section style={{ background: "var(--card-secondary)" }}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 md:py-20">
          <h2 className="text-3xl md:text-5xl mb-8">Good questions</h2>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="card px-6">
                <summary className="flex items-center justify-between gap-4 py-5 font-extrabold text-lg">
                  {f.q}
                  <CaretDown size={20} weight="bold" className="caret flex-shrink-0" style={{ color: "var(--primary)" }} />
                </summary>
                <p className="pb-6 text-[17px] leading-relaxed max-w-[65ch]" style={{ color: "var(--foreground-secondary)" }}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
