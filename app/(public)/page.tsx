import Link from "next/link";
import { ArrowRight, Certificate, HandWaving, CaretDown, PlayCircle, SealCheck, Heartbeat, ForkKnife, Plant, Moon, Brain, FlowerLotus } from "@phosphor-icons/react/ssr";
import { createClient } from "@/lib/supabase/server";
import { getCurriculumCounts } from "@/lib/curriculumCounts";
import { accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import CourseCard from "@/components/CourseCard";

const STEPS = [
  { title: "Ask to join", body: "Pick a course and send a request. There is nothing to pay.", icon: HandWaving, hue: "rose" },
  { title: "Get the green light", body: "Your CLP care team approves it and opens the course for you.", icon: SealCheck, hue: "teal" },
  { title: "Watch and try", body: "Short lessons, notes and quizzes. Your place is always saved.", icon: PlayCircle, hue: "blue" },
  { title: "Show it off", body: "Finish every lesson to earn a certificate anyone can verify.", icon: Certificate, hue: "amber" },
];

const HERO_ICONS = [Heartbeat, FlowerLotus, Brain, ForkKnife, Moon, Plant];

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
      <section className="page-width pt-6">
        <div className="ink-surface rounded-[20px] overflow-hidden px-6 py-10 sm:px-12 sm:py-14 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-10 items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl leading-[1.08]">Get good at feeling good</h1>
            <p className="text-base sm:text-lg leading-relaxed max-w-[46ch] mt-4" style={{ color: "var(--on-ink-muted)" }}>
              Bite-size video courses from the Clinic Living Plus care team. Learn how food, hormones
              and habits work, then put it into practice.
            </p>
            <div className="flex items-center gap-2 flex-wrap mt-7">
              <Link href="/courses" className="btn-highlight inline-flex items-center gap-2 px-5 py-3 rounded-xl text-[15px]">
                Find a course <ArrowRight size={16} weight="bold" />
              </Link>
              <a href="#how-it-works" className="px-5 py-3 rounded-xl font-semibold text-[15px] hover:underline">How it works</a>
            </div>
          </div>
          <div className="hidden lg:grid grid-cols-3 gap-3 w-full max-w-sm ml-auto" aria-hidden="true">
            {HERO_ICONS.map((HeroIcon, i) => (
              <span key={i} className="glass aspect-square rounded-2xl flex items-center justify-center"><HeroIcon size={40} weight="duotone" /></span>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="page-width pt-12 md:pt-14">
          <h2 className="text-xl md:text-2xl mb-5">What do you want to work on?</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {categories.map((category) => {
              const hue = accentFor(category);
              const TopicIcon = categoryIcon(category);
              return (
                <Link
                  key={category}
                  href={`/courses?category=${encodeURIComponent(category)}`}
                  className="card card-hover p-4 flex items-center gap-3"
                  style={worldStyle(hue)}
                >
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--tint)", color: "var(--world-text)" }}>
                    <TopicIcon size={20} weight="fill" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-semibold leading-snug min-w-0">{category}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {courses.length > 0 && (
        <section className="page-width py-12 md:py-14">
          <div className="flex items-end justify-between gap-6 flex-wrap mb-5">
            <h2 className="text-xl md:text-2xl">Fresh from the clinic</h2>
            <Link href="/courses" className="inline-flex items-center gap-1.5 font-semibold text-[15px]" style={{ color: "var(--primary)" }}>
              See all courses <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((course) => {
              const tally = counts.get(course.id);
              return <CourseCard key={course.id} course={course} modules={tally?.modules ?? 0} lessons={tally?.lessons ?? 0} />;
            })}
          </div>
        </section>
      )}

      <section id="how-it-works" className="scroll-mt-16 page-width pb-12 md:pb-14">
        <h2 className="text-xl md:text-2xl mb-5">How it works</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((step, i) => {
            const StepIcon = step.icon;
            return (
              <li key={step.title} className="card p-5">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: `var(--accent-${step.hue}-light)`, color: `var(--accent-${step.hue})` }}>
                  <StepIcon size={20} weight="fill" />
                </span>
                <h3 className="text-base font-semibold mb-1">{i + 1}. {step.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>{step.body}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <div className="page-width pb-14 grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)] gap-x-6">
          <h2 className="text-xl md:text-2xl mb-5">Good questions</h2>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="card px-5">
                <summary className="flex items-center justify-between gap-4 py-3.5 font-semibold text-[15px]">
                  {f.q}
                  <CaretDown size={16} weight="bold" className="caret flex-shrink-0" style={{ color: "var(--primary)" }} />
                </summary>
                <p className="pb-4 text-[15px] leading-relaxed max-w-[65ch]" style={{ color: "var(--foreground-secondary)" }}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
