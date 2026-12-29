import Link from "next/link";
import Mosaic from "@/components/Mosaic";

export const metadata = { title: "Get an account" };

export default function SignupPage() {
  return (
    <div className="page-width py-12 md:py-16">
      <div className="card p-2.5 grid lg:grid-cols-2 items-stretch max-w-5xl mx-auto">
        <div className="px-5 py-8 sm:p-10 self-center">
          <h1 className="text-4xl leading-tight mb-4">Your care team sets up your account</h1>
          <p className="text-base leading-relaxed mb-7" style={{ color: "var(--foreground-secondary)" }}>
            Contact Clinic Living Plus and ask for access. You can sign in as soon as they send your details.
          </p>
          <div className="flex gap-3 flex-wrap">
            <Link href="/login" className="primary-gradient px-6 py-3 rounded-full text-[15px]">Sign in</Link>
            <Link href="/courses" className="px-6 py-3 rounded-full text-[15px] font-semibold border" style={{ borderColor: "var(--border)" }}>Browse courses</Link>
          </div>
        </div>
        <Mosaic />
      </div>
    </div>
  );
}
