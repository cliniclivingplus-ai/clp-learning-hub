"use client";

export default function PrintCertificateButton() {
  return (
    <button
      onClick={() => window.print()}
      className="text-[15px] font-bold px-4 py-2 rounded-xl primary-gradient"
    >
      Download / Print PDF
    </button>
  );
}
