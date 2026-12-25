import { getActor } from "@/lib/auth";
import { BookOpen } from "@phosphor-icons/react/ssr";
import { getManagedCourses, countLessons } from "@/lib/instructor";
import { redirect } from "next/navigation";
import Link from "next/link";
import StaffCourseRow from "@/components/StaffCourseRow";
import { categoryPillStyle } from "@/lib/categoryColor";

export const metadata = { title: "My Courses" };

export default async function InstructorCoursesPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  const courses = await getManagedCourses(actor);

  return (
    <div className="p-5 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-5 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl" style={{ color: "var(--foreground)" }}>My Courses</h1>
          <p className="text-[15px] mt-1" style={{ color: "var(--foreground-secondary)" }}>
            {courses.length} course{courses.length !== 1 ? "s" : ""} you own
          </p>
        </div>
        <Link href="/instructor/courses/new" className="px-5 py-2.5 rounded-xl text-[15px] font-bold primary-gradient">
          + New course
        </Link>
      </div>

      {courses.length > 0 ? (
        <ul className="card overflow-hidden">
          {courses.map((course) => {
            const modules = course.modules?.length ?? 0;
            const lessons = countLessons(course);
            return (
              <StaffCourseRow
                key={course.id}
                basePath={`/instructor/courses/${course.id}`}
                title={course.title}
                category={course.category}
                thumbnailUrl={course.thumbnail_url}
                published={course.published}
                meta={`${modules} module${modules !== 1 ? "s" : ""}, ${lessons} lesson${lessons !== 1 ? "s" : ""}`}
                categorySlot={course.category
                  ? <span className="font-bold px-2.5 py-0.5 rounded-full" style={categoryPillStyle(course.category)}>{course.category}</span>
                  : <span>No category</span>}
              />
            );
          })}
        </ul>
      ) : (
        <div className="text-center py-16 rounded-2xl border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-4" style={{ background: "var(--accent-blue-light)", color: "var(--accent-blue)" }}><BookOpen size={22} weight="fill" /></div>
          <h3 className="font-bold mb-2" style={{ color: "var(--foreground)" }}>No courses yet</h3>
          <p className="text-[15px] max-w-md mx-auto mb-6" style={{ color: "var(--foreground-secondary)" }}>
            Create your first course, or ask a CLP admin to assign you an existing one.
          </p>
          <Link href="/instructor/courses/new" className="inline-block px-5 py-2.5 rounded-xl text-[15px] font-bold primary-gradient">
            Create a course
          </Link>
        </div>
      )}
    </div>
  );
}
