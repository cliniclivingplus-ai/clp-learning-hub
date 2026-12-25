"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Mosaic from "@/components/Mosaic";
import { Eye, EyeSlash } from "@phosphor-icons/react";
export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const handleLogin = async () => {
    if (!email || !password) return;
    setLoading(true); setError("");

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) { setError("Incorrect email or password. Please try again."); return; }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: patient } = await supabase
      .from("patients")
      .select("role")
      .eq("auth_user_id", user.id)
      .single();

    // router.push, not a full window.location reload - the whole app's JS
    // is already loaded, no reason to throw it away and re-download it just
    // to land on the next page.
    const destination = patient?.role === "admin" ? "/admin" : patient?.role === "instructor" ? "/instructor" : "/my-learning";
    router.push(destination);
    router.refresh();
  };
  return (
    <div className="grid lg:grid-cols-2 min-h-[calc(100dvh-4rem)]">
      <div className="hidden lg:flex ink-surface flex-col justify-center gap-10 p-14">
        <Mosaic className="w-full max-w-md" />
        <p className="display text-5xl leading-[1.02] max-w-[14ch]">Your next lesson is waiting</p>
      </div>
      <div className="flex items-center justify-center px-4 sm:px-8 py-14">
        <div className="w-full max-w-sm">
          <h1 className="text-5xl mb-3">Welcome back</h1>
          <p className="mb-8" style={{ color: "var(--foreground-secondary)" }}>Use the details your care team gave you.</p>
          <div className="mb-4">
            <label htmlFor="email" className="block text-base font-extrabold mb-2" style={{ color: "var(--foreground)" }}>Email address</label>
            <input id="email" autoComplete="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              placeholder="your@email.com" className="w-full px-4 py-3.5 rounded-2xl border-2 text-base font-bold"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          </div>
          <div className="mb-4">
            <label htmlFor="password" className="block text-base font-extrabold mb-2" style={{ color: "var(--foreground)" }}>Password</label>
            {/* The reveal button sits inside the field, so the input keeps room
                for it on the right rather than running under the icon. */}
            <div className="relative">
              <input id="password" autoComplete="current-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                placeholder="••••••••" className="w-full pl-4 pr-11 py-3.5 rounded-2xl border-2 text-base font-bold"
                style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
              <button type="button" onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-lg"
                style={{ color: "var(--foreground-muted)" }}>
                {showPassword ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
              </button>
            </div>
          </div>
          {error && <p className="text-[15px] mb-3" role="alert" style={{ color: "var(--danger)" }}>{error}</p>}
          <button onClick={handleLogin} disabled={loading || !email || !password}
            className="w-full py-4 mt-2 rounded-2xl text-lg primary-gradient disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? "Signing in..." : "Sign in"}
          </button>
          <p className="text-[15px] mt-6" style={{ color: "var(--foreground-muted)" }}>No account yet? Contact your CLP care team.</p>
        </div>
      </div>
    </div>
  );
}
