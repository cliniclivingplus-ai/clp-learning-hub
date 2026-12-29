"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import CourseCover from "@/components/CourseCover";
import { accentFor, worldStyle } from "@/lib/categoryColor";

export type DepthCourse = {
  id: string; slug: string; title: string; category: string | null; thumbnail_url: string | null; lessons: number;
};

/**
 * Courses as a stack with depth: the front one is in focus, its neighbours sit
 * further back on either side. Swipe it, click a neighbour, or use the arrows.
 * It never moves on its own.
 */
export default function DepthCarousel({ courses }: { courses: DepthCourse[] }) {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const count = courses.length;
  if (count === 0) return null;

  const go = (step: number) => setActive((i) => (i + step + count) % count);
  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 48) go(info.offset.x < 0 ? 1 : -1);
  };

  return (
    <section aria-label="Newest courses" aria-roledescription="carousel" className="w-full">
      <motion.div
        className="relative h-[20.5rem] sm:h-[23rem] touch-pan-y select-none"
        style={{ perspective: 1200 }}
        onPanEnd={onPanEnd}
      >
        {courses.map((course, i) => {
          // Shortest way round, so the last card sits just left of the first.
          let offset = i - active;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const depth = Math.abs(offset);
          const front = offset === 0;
          return (
            <motion.div
              key={course.id}
              className="absolute left-1/2 top-0 w-[17.5rem] sm:w-[20.5rem] -ml-[8.75rem] sm:-ml-[10.25rem]"
              initial={false}
              animate={{
                x: `${offset * 40}%`, y: depth * 16, z: -depth * 150, rotateY: reduce ? 0 : offset * -14,
                opacity: depth > 2 ? 0 : 1 - depth * 0.22, filter: `blur(${depth * 1.5}px)`,
              }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 190, damping: 25 }}
              style={{ zIndex: 10 - depth, pointerEvents: depth > 1 ? "none" : "auto" }}
              aria-hidden={!front}
            >
              <Link
                href={`/courses/${course.slug}`}
                draggable={false}
                tabIndex={front ? 0 : -1}
                onClick={(e) => { if (!front) { e.preventDefault(); setActive(i); } }}
                className="card popover block p-2.5"
                style={worldStyle(accentFor(course.category))}
              >
                <CourseCover title={course.title} category={course.category} thumbnailUrl={course.thumbnail_url} className="rounded-[18px]" />
                <span className="block px-2.5 pt-3.5 pb-2 min-h-[6.6rem]">
                  <span className="block text-[13px] font-semibold" style={{ color: "var(--world-text)" }}>
                    {course.category ?? "Course"}, {course.lessons} lesson{course.lessons !== 1 ? "s" : ""}
                  </span>
                  <span className="display block text-lg leading-snug mt-1 line-clamp-2">{course.title}</span>
                </span>
              </Link>
            </motion.div>
          );
        })}
      </motion.div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-3 mt-1">
          <button type="button" onClick={() => go(-1)} aria-label="Previous course" className="glass w-11 h-11 rounded-full flex items-center justify-center">
            <ArrowLeft size={17} weight="bold" />
          </button>
          <span className="text-sm font-semibold tabular w-14 text-center" aria-live="polite">{active + 1} of {count}</span>
          <button type="button" onClick={() => go(1)} aria-label="Next course" className="glass w-11 h-11 rounded-full flex items-center justify-center">
            <ArrowRight size={17} weight="bold" />
          </button>
        </div>
      )}
    </section>
  );
}
