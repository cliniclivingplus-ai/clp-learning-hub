"use client";
import { SignOut } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

/** Inherits its text colour, so it works on both light and ink surfaces. */
export default function SignOutButton() {
  const supabase = createClient();
  const router = useRouter();
  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };
  return (
    <button onClick={handleSignOut} aria-label="Sign out" className="nav-item w-full h-11 flex items-center gap-3 px-3 text-[15px] font-semibold">
      <SignOut size={20} weight="bold" className="flex-shrink-0" />
      <span className="rail-text">Sign out</span>
    </button>
  );
}
