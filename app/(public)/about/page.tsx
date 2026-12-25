import Link from "next/link";
import Mosaic from "@/components/Mosaic";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
      <div>
      <h1 className="text-5xl md:text-6xl mb-6">About the Learning Hub</h1>
      <p className="text-xl leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
        CLP Learning Hub is the patient education platform of Clinic Living Plus, a longevity and
        disease-reversal clinic based in Bangalore. Our courses are designed and recorded by our
        clinical team to help patients understand their health journeys.
      </p>
      <Link href="/courses" className="primary-gradient inline-block mt-9 px-6 py-3.5 rounded-xl font-extrabold">Explore courses</Link>
      </div>
      <Mosaic />
    </div>
  );
}
