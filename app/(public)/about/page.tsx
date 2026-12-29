import Link from "next/link";
import Mosaic from "@/components/Mosaic";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="page-width py-12 md:py-16">
      <div className="card p-2.5 grid lg:grid-cols-2 items-stretch">
        <div className="px-5 py-8 sm:p-12 self-center">
          <h1 className="text-4xl md:text-5xl leading-[1.04] mb-5">About the Learning Hub</h1>
          <p className="text-lg leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
            CLP Learning Hub is the patient education platform of Clinic Living Plus, a longevity and
            disease-reversal clinic based in Bangalore. Our courses are designed and recorded by our
            clinical team to help patients understand their health journeys.
          </p>
          <Link href="/courses" className="primary-gradient inline-flex items-center h-12 mt-8 px-6 rounded-full text-base">Explore courses</Link>
        </div>
        <Mosaic className="lg:min-h-[30rem]" />
      </div>
    </div>
  );
}
