"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Comet from "@/components/ui/Comet";
import { toast } from "@/components/ui/Feedback";

export default function EnrollmentActions({ id }: { id: string }) {
  const router = useRouter();
  const [acting, setActing] = useState(false);

  const handleAction = async (action: "approve" | "reject") => {
    setActing(true);
    const res = await fetch(`/api/enrollments/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setActing(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not save that decision.");
      return;
    }
    toast.success(action === "approve" ? "Approved. The course is open for them now." : "Request rejected.");
    router.refresh();
  };

  return (
    <div className="flex items-center gap-2 flex-shrink-0">
      <button
        onClick={() => handleAction("approve")}
        disabled={acting}
        className="px-4 py-2 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60"
      >
        {acting ? <Comet size={18} /> : "Approve"}
      </button>
      <button
        onClick={() => handleAction("reject")}
        disabled={acting}
        className="px-4 py-2 rounded-xl text-[15px] font-bold border disabled:opacity-60"
        style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
      >
        Reject
      </button>
    </div>
  );
}