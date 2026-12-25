import Link from "next/link";
import Mosaic from "@/components/Mosaic";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="page-width py-10 md:py-14 grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
      <div>
      <h1 className="text-[1.75rem] md:text-4xl mb-4">About the Learning Hub</h1>
      <p className="text-base leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
        CLP Learning Hub is the patient education platform of Clinic Living Plus, a longevity and
        disease-reversal clinic based in Bangalore. Our courses are designed and recorded by our
        clinical team to help patients understand their health journeys.
      </p>
      <Link href="/courses" className="primary-gradient inline-block mt-7 px-5 py-2.5 rounded-xl text-[15px]">Explore courses</Link>
      </div>
      <Mosaic />
    </div>
  );
}
