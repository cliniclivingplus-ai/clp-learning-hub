"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Mosaic from "@/components/Mosaic";
import { Eye, EyeSlash } from "@phosphor-icons/react";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err) {
      setError(
        err === "auth_failed"
          ? "Sign-in link could not be completed. Please try again."
          : err
      );
    }

    // Handle Supabase implicit invite/magic-link redirect (#access_token=...&refresh_token=...)
    if (window.location.hash && window.location.hash.includes("access_token=")) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const access_token = hashParams.get("access_token");
      const refresh_token = hashParams.get("refresh_token");
      if (access_token && refresh_token) {
        setLoading(true);
        supabase.auth.setSession({ access_token, refresh_token }).then(async ({ data, error: sessErr }) => {
          if (sessErr || !data.user) {
            setLoading(false);
            setError("That invitation link has expired. Ask your care team for a new one.");
            return;
          }
          const { data: patient } = await supabase
            .from("patients")
            .select("role")
            .eq("auth_user_id", data.user.id)
            .maybeSingle();
          const dest =
            patient?.role === "admin"
              ? "/admin"
              : patient?.role === "instructor"
                ? "/instructor"
                : "/my-learning";
          router.replace(dest);
          router.refresh();
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setGoogleLoading(false);
      setError(error.message || "Could not start Google sign-in.");
    }
  };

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
    <div className="page-width flex items-center justify-center min-h-[calc(100dvh-9rem)] py-10">
      <div className="card w-full max-w-4xl p-2 grid lg:grid-cols-2">
        <Mosaic className="hidden lg:grid content-center" />
        <div className="w-full max-w-sm mx-auto px-4 sm:px-6 py-8 lg:py-12">
          <h1 className="text-[1.75rem] mb-1.5">Welcome back</h1>
          <p className="text-[15px] mb-6" style={{ color: "var(--foreground-secondary)" }}>Use the details your care team gave you.</p>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading || loading}
            className="w-full py-2.5 px-4 rounded-xl border text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
            style={{
              borderColor: "var(--border)",
              background: "var(--card)",
              color: "var(--foreground)",
            }}
          >
            <GoogleIcon />
            {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1" style={{ background: "var(--border)" }} />
            <span className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>or</span>
            <div className="h-px flex-1" style={{ background: "var(--border)" }} />
          </div>

          <div className="mb-4">
            <label htmlFor="email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Email address</label>
            <input id="email" autoComplete="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              placeholder="your@email.com" className="w-full px-4 py-2.5 rounded-xl border text-base"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          </div>
          <div className="mb-4">
            <label htmlFor="password" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Password</label>
            {/* The reveal button sits inside the field, so the input keeps room
                for it on the right rather than running under the icon. */}
            <div className="relative">
              <input id="password" autoComplete="current-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                placeholder="••••••••" className="w-full pl-4 pr-11 py-2.5 rounded-xl border text-base"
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
          <button onClick={handleLogin} disabled={loading || googleLoading || !email || !password}
            className="w-full py-2.5 mt-2 rounded-xl text-[15px] primary-gradient disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? "Signing in..." : "Sign in"}
          </button>
          <p className="text-sm mt-5" style={{ color: "var(--foreground-muted)" }}>No account yet? Contact your CLP care team.</p>
        </div>
      </div>
    </div>
  );
}
