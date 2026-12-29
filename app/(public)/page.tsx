import Link from "next/link";
import { ArrowRight, Certificate, HandWaving, CaretDown, PlayCircle, SealCheck } from "@phosphor-icons/react/ssr";
import { createClient } from "@/lib/supabase/server";
import { getCurriculumCounts } from "@/lib/curriculumCounts";
import { accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import CourseCard from "@/components/CourseCard";
import DepthCarousel from "@/components/motion/DepthCarousel";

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
      <div className="scene-top" aria-hidden="true" />

      <section className="page-width pt-12 pb-12 lg:pt-16 lg:pb-20 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-x-8 gap-y-12 items-center">
        <div className="rise">
          <h1 className="text-[2.9rem] sm:text-6xl lg:text-[4.4rem] leading-[0.98]">Get good at feeling good</h1>
          <p className="text-lg leading-relaxed max-w-[42ch] mt-6 font-medium" style={{ color: "var(--foreground-secondary)" }}>
            Bite-size video courses from the Clinic Living Plus care team. Learn how food, hormones
            and habits work, then put it into practice.
          </p>
          <div className="flex items-center gap-3 flex-wrap mt-8">
            <Link href="/courses" className="primary-gradient inline-flex items-center gap-2 h-[3.25rem] px-7 rounded-full text-base">
              Find a course <ArrowRight size={17} weight="bold" />
            </Link>
            <a href="#how-it-works" className="glass inline-flex items-center h-[3.25rem] px-6 rounded-full font-semibold text-base">How it works</a>
          </div>
        </div>
        {/* Clipped, so the back cards never widen a phone page, and faded so the cut is soft. */}
        <div className="min-w-0 -mx-4 lg:-ml-14 px-4 py-3 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_16%,#000_84%,transparent)]">
          <DepthCarousel
            courses={courses.map((c) => ({
              id: c.id, slug: c.slug, title: c.title, category: c.category, thumbnail_url: c.thumbnail_url,
              lessons: counts.get(c.id)?.lessons ?? 0,
            }))}
          />
        </div>
      </section>

      {categories.length > 0 && (
        <section className="page-width pb-16">
          <h2 className="text-2xl md:text-[1.75rem] mb-5">What do you want to work on?</h2>
          <div className="stagger flex gap-3 overflow-x-auto -mx-4 px-4 py-1 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:overflow-visible [scrollbar-width:none]">
            {categories.map((category) => {
              const TopicIcon = categoryIcon(category);
              return (
                <Link
                  key={category}
                  href={`/courses?category=${encodeURIComponent(category)}`}
                  className="world-surface card-hover rounded-[26px] overflow-hidden p-5 h-40 w-40 sm:w-auto flex-shrink-0 flex flex-col justify-between"
                  style={worldStyle(accentFor(category))}
                >
                  <span className="glass w-12 h-12 rounded-full flex items-center justify-center" aria-hidden="true">
                    <TopicIcon size={22} weight="fill" />
                  </span>
                  <span className="display text-lg leading-tight">{category}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {courses.length > 0 && (
        <section className="page-width pb-16">
          <div className="flex items-end justify-between gap-6 flex-wrap mb-5">
            <h2 className="text-2xl md:text-[1.75rem]">Fresh from the clinic</h2>
            <Link href="/courses" className="inline-flex items-center gap-1.5 font-semibold text-[15px] hover:underline" style={{ color: "var(--primary)" }}>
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

      <section id="how-it-works" className="scroll-mt-28 page-width pb-16">
        <div className="card px-6 py-8 sm:p-10">
          <h2 className="text-2xl md:text-[1.75rem] mb-8">How it works</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
            {STEPS.map((step, i) => {
              const StepIcon = step.icon;
              return (
                <li key={step.title} className="relative flex lg:block gap-4">
                  {/* The line that joins one step to the next. */}
                  {i < STEPS.length - 1 && (
                    <span className="hidden lg:block absolute top-6 left-16 -right-3 h-0.5 rounded-full" style={{ background: "var(--beige)" }} aria-hidden="true" />
                  )}
                  <span className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white" style={{ background: `var(--deep-${step.hue})` }}>
                    <StepIcon size={22} weight="fill" />
                  </span>
                  <span className="block lg:mt-5">
                    <h3 className="display text-lg mb-1">{step.title}</h3>
                    <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>{step.body}</p>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="page-width pb-16 grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)] gap-x-6">
        <h2 className="text-2xl md:text-[1.75rem] mb-5">Good questions</h2>
        <div className="space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="card px-6">
              <summary className="flex items-center justify-between gap-4 py-4 font-semibold text-base">
                {f.q}
                <CaretDown size={16} weight="bold" className="caret flex-shrink-0" style={{ color: "var(--primary)" }} />
              </summary>
              <p className="pb-5 text-[15px] leading-relaxed max-w-[65ch]" style={{ color: "var(--foreground-secondary)" }}>{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
