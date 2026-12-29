"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function IssueCertificateButton({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issue = async () => {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/certificates/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentId }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.message || "Could not issue certificate");
      return;
    }
    router.push(`/certificates/${data.certificateId}`);
  };

  return (
    <div className="flex flex-col items-end gap-1 flex-shrink-0">
      <button
        onClick={issue}
        disabled={loading}
        className="text-[15px] font-bold px-5 py-2.5 rounded-full disabled:opacity-60 btn-highlight"
      >
        {loading ? "Issuing…" : "Issue certificate"}
      </button>
      {error && <p className="text-[13px]" role="alert">{error}</p>}
    </div>
  );
}
