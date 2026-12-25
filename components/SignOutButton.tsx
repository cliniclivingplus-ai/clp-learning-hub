"use client";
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
    <button onClick={handleSignOut} className="w-full text-left text-[15px] px-3 py-2 rounded-lg hover:underline">
      Sign out
    </button>
  );
}
