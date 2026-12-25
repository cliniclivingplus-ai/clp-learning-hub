import Link from "next/link";

export const metadata = { title: "Get an account" };

export default function SignupPage() {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
      <h1 className="text-[1.75rem] leading-tight mb-3">Your care team sets up your account</h1>
      <p className="text-base leading-relaxed mb-6" style={{ color: "var(--foreground-secondary)" }}>
        Contact Clinic Living Plus and ask for access. You can sign in as soon as they send your details.
      </p>
      <div className="flex gap-3 flex-wrap">
        <Link href="/login" className="primary-gradient px-5 py-2.5 rounded-xl text-[15px] font-semibold">Sign in</Link>
        <Link href="/courses" className="px-5 py-2.5 rounded-xl text-[15px] font-semibold border" style={{ borderColor: "var(--border)" }}>Browse courses</Link>
      </div>
    </div>
  );
}
