import Link from "next/link";

export const metadata = { title: "Get an account" };

export default function SignupPage() {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
      <h1 className="text-5xl mb-4">Your care team sets up your account</h1>
      <p className="text-lg leading-relaxed mb-8" style={{ color: "var(--foreground-secondary)" }}>
        Contact Clinic Living Plus and ask for access. You can sign in as soon as they send your details.
      </p>
      <div className="flex gap-3 flex-wrap">
        <Link href="/login" className="primary-gradient px-6 py-3 rounded-xl font-extrabold">Sign in</Link>
        <Link href="/courses" className="px-6 py-3 rounded-xl font-extrabold border" style={{ borderColor: "var(--border)" }}>Browse courses</Link>
      </div>
    </div>
  );
}
