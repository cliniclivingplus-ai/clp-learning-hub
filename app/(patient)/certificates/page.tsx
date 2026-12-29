import { createClient } from "@/lib/supabase/server";
import { Certificate, ArrowRight } from "@phosphor-icons/react/ssr";
import { redirect } from "next/navigation";
import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import DecodeText from "@/components/motion/DecodeText";
import { accentFor, worldStyle } from "@/lib/categoryColor";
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
    <div className="page-width pt-10 pb-14">
      <PageHeader title="Certificates" description="Every course you finish earns a certificate anyone can verify." />

      {rows.length > 0 ? (
        <div className="stagger grid grid-cols-1 lg:grid-cols-2 gap-5">
          {rows.map((row) => (
            <article
              key={row.enrollmentId}
              className="world-surface rounded-[26px] overflow-hidden p-6 sm:p-7 min-h-52 flex flex-col justify-between gap-8"
              style={worldStyle(accentFor(row.course?.category))}
            >
              <div className="flex items-start justify-between gap-5">
                <div className="min-w-0">
                  {row.course?.category && <p className="text-sm font-medium mb-1.5" style={{ color: "var(--on-ink-muted)" }}>{row.course.category}</p>}
                  <h2 className="text-xl sm:text-2xl leading-snug max-w-[22ch]">{row.course?.title}</h2>
                </div>
                <span className="glass w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0" aria-hidden="true">
                  <Certificate size={26} weight="fill" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <p className="text-[15px] font-medium" style={{ color: "var(--on-ink-muted)" }}>
                  {row.certificate ? <DecodeText text={row.certificate.certificate_number} /> : "Ready to issue"}
                </p>
                {row.certificate ? (
                  <Link href={`/certificates/${row.certificate.id}`} className="btn-highlight text-[15px] px-5 py-2.5 rounded-full inline-flex items-center gap-2">
                    View certificate <ArrowRight size={15} weight="bold" />
                  </Link>
                ) : (
                  <IssueCertificateButton enrollmentId={row.enrollmentId} />
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Certificate size={26} weight="fill" />}
          title="No certificates yet"
          description="Finish every lesson in a course and your certificate appears here automatically."
          action={<ButtonLink href="/my-learning" iconRight={<ArrowRight size={15} weight="bold" />}>Go to my learning</ButtonLink>}
          tone="var(--deep-amber)"
        />
      )}
    </div>
  );
}
