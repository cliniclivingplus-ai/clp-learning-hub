import { createClient } from "@/lib/supabase/server";
import { Certificate, ArrowRight } from "@phosphor-icons/react/ssr";
import { redirect } from "next/navigation";
import Link from "next/link";
import IssueCertificateButton from "./IssueCertificateButton";

export const metadata = { title: "Certificates" };

export default async function CertificatesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients").select("id").eq("auth_user_id", user.id).single();

  const { data: completed } = await supabase
    .from("enrollments")
    .select(`id, completed_at, courses (slug, title, category), certificates (id, certificate_number, issued_at)`)
    .eq("patient_id", patient?.id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false });

  const rows = (completed || []).map((enrollment: any) => ({
    enrollmentId: enrollment.id,
    course: enrollment.courses,
    // Supabase returns an array for the reverse relation.
    certificate: Array.isArray(enrollment.certificates)
      ? enrollment.certificates[0] ?? null
      : enrollment.certificates ?? null,
  }));

  return (
    <div className="page-width pt-8 pb-14 md:pt-10">
      <div className="mb-6">
        <h1 className="text-2xl md:text-[2rem]" style={{ color: "var(--foreground)" }}>Certificates</h1>
        <p className="text-[15px] mt-1" style={{ color: "var(--foreground-secondary)" }}>
          Every course you finish earns a verifiable certificate.
        </p>
      </div>

      {rows.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {rows.map((row) => (
            <div key={row.enrollmentId} className="card p-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4 flex-1 min-w-[200px]">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "var(--accent-amber-light)", color: "var(--accent-amber)" }}
                >
                  <Certificate size={24} weight="fill" />
                </div>
                <div className="min-w-0">
                  {row.course?.category && (
                    <span
                      className="text-[13px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: "var(--primary-light)", color: "var(--primary)" }}
                    >
                      {row.course.category}
                    </span>
                  )}
                  <h2 className="text-base leading-snug mt-1.5" style={{ color: "var(--foreground)" }}>
                    {row.course?.title}
                  </h2>
                  {row.certificate ? (
                    <p className="text-[13px] mt-1 font-mono" style={{ color: "var(--foreground-muted)" }}>
                      {row.certificate.certificate_number}
                    </p>
                  ) : (
                    <p className="text-[13px] mt-1" style={{ color: "var(--foreground-muted)" }}>
                      Ready to issue
                    </p>
                  )}
                </div>
              </div>

              {row.certificate ? (
                <Link
                  href={`/certificates/${row.certificate.id}`}
                  className="text-[15px] font-bold px-4 py-2 rounded-xl flex-shrink-0 primary-gradient"
                >
                  View Certificate
                </Link>
              ) : (
                <IssueCertificateButton enrollmentId={row.enrollmentId} />
              )}
            </div>
          ))}
        </div>
      ) : (
        <div
          className="card text-center px-6 py-16"
        >
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-4" style={{ background: "var(--accent-amber-light)", color: "var(--accent-amber)" }}><Certificate size={22} weight="fill" /></div>
          <p className="mb-1" style={{ color: "var(--foreground-secondary)" }}>
            No certificates yet.
          </p>
          <p className="text-[15px] mb-6" style={{ color: "var(--foreground-muted)" }}>
            Finish every lesson in a course and your certificate appears here automatically.
          </p>
          <Link href="/my-learning" className="text-[15px] font-bold" style={{ color: "var(--primary)" }}>
            Back to My Learning
          </Link>
        </div>
      )}
    </div>
  );
}
