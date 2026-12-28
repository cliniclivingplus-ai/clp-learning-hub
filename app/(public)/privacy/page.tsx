import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — CLP Learning Hub",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="page-width py-12 max-w-3xl mx-auto">
      <div className="card p-6 sm:p-10 space-y-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: "var(--foreground)" }}>
            Privacy Policy
          </h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Clinic Living Plus (CLP Learning Hub) · Last updated December 2026
          </p>
        </div>

        <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
          Clinic Living Plus (&ldquo;CLP&rdquo;) respects your privacy. This policy explains what information CLP Learning Hub collects when you sign in and use our courses, and how we use and protect it.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-bold" style={{ color: "var(--foreground)" }}>1. Information We Collect</h2>
          <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            When you sign in using email or Google Sign-In, we collect your name and email address to identify your learner account, grant access to your enrolled courses, track lesson completion, save quiz and assignment submissions, and issue completion certificates.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold" style={{ color: "var(--foreground)" }}>2. How We Use Your Information</h2>
          <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            We use your account details solely to deliver your educational programs, support your progress with the CLP care team, and send essential sign-in or password reset emails. We never sell or share your personal data with third-party advertisers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold" style={{ color: "var(--foreground)" }}>3. Data Storage &amp; Security</h2>
          <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            Account authentication and learning records are stored securely using encrypted connections and role-based access controls. Only authorized Clinic Living Plus administrators and instructors can view learner progress for coaching and support.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold" style={{ color: "var(--foreground)" }}>4. Contact Us</h2>
          <p className="text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            If you have questions about your data or wish to request account deletion, please contact the Clinic Living Plus team at{" "}
            <a href="mailto:cliniclivingplus.ai@gmail.com" className="underline font-semibold" style={{ color: "var(--primary)" }}>
              cliniclivingplus.ai@gmail.com
            </a>.
          </p>
        </section>

        <div className="pt-4 border-t" style={{ borderColor: "var(--border)" }}>
          <Link href="/login" className="text-[15px] font-bold" style={{ color: "var(--primary)" }}>
            ← Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
