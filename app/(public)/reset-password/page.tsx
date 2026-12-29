"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Mosaic from "@/components/Mosaic";
import { Eye, EyeSlash, CheckCircle, ArrowLeft } from "@phosphor-icons/react";

export default function ResetPasswordPage() {
  const supabase = createClient();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      // Handle implicit hash recovery tokens if Supabase redirected with #access_token=...
      if (window.location.hash && window.location.hash.includes("access_token=")) {
        const hashParams = new URLSearchParams(window.location.hash.slice(1));
        const access_token = hashParams.get("access_token");
        const refresh_token = hashParams.get("refresh_token");
        if (access_token && refresh_token) {
          await supabase.auth.setSession({ access_token, refresh_token });
        }
      }
      const { data: { session } } = await supabase.auth.getSession();
      setHasSession(Boolean(session));
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdate = async () => {
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (updateErr) {
      setError(updateErr.message || "Could not update password.");
      return;
    }

    setDone(true);
    const { data: { user } } = await supabase.auth.getUser();
    let destination = "/my-learning";
    if (user) {
      const { data: patient } = await supabase
        .from("patients")
        .select("role")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (patient?.role === "admin") destination = "/admin";
      else if (patient?.role === "instructor") destination = "/instructor";
    }
    setTimeout(() => {
      router.replace(destination);
      router.refresh();
    }, 1200);
  };

  const inputStyle = {
    borderColor: "var(--border)",
    background: "var(--background)",
    color: "var(--foreground)",
  };

  return (
    <div className="page-width flex items-center justify-center min-h-[calc(100dvh-9rem)] py-10">
      <div className="scene-top" aria-hidden="true" />
      <div className="card popover rise w-full max-w-5xl p-2.5 grid lg:grid-cols-2">
        <Mosaic className="hidden lg:block" />
        <div className="w-full max-w-sm mx-auto px-4 sm:px-6 py-8 lg:py-12">
          <h1 className="text-3xl mb-2">Set a new password</h1>
          <p className="text-[15px] mb-6" style={{ color: "var(--foreground-secondary)" }}>
            Choose a strong password of at least 8 characters for your CLP Learning Hub account.
          </p>

          {!ready ? (
            <p className="text-[14px]" style={{ color: "var(--foreground-muted)" }}>
              Verifying your reset link…
            </p>
          ) : !hasSession ? (
            <div className="space-y-4">
              <div
                className="rounded-xl p-4 text-[14px]"
                style={{ background: "var(--danger-light)", color: "var(--danger)" }}
              >
                This password reset link is invalid or has expired. Please request a new one from the login page.
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-[15px] font-bold"
                style={{ color: "var(--primary)" }}
              >
                <ArrowLeft size={15} weight="bold" /> Back to Sign in
              </Link>
            </div>
          ) : done ? (
            <div
              className="rounded-xl p-5 text-center space-y-2"
              style={{ background: "var(--success-light)", color: "var(--success)" }}
            >
              <CheckCircle size={28} weight="fill" className="mx-auto" />
              <p className="font-bold text-[15px]">Password updated!</p>
              <p className="text-[13px]" style={{ color: "var(--foreground-secondary)" }}>
                Taking you to your dashboard…
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="new-pw" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                  New password
                </label>
                <div className="relative">
                  <input
                    id="new-pw"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    className="w-full pl-4 pr-11 py-2.5 rounded-xl border text-base"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-lg"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {showPassword ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-pw" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                  Confirm new password
                </label>
                <div className="relative">
                  <input
                    id="confirm-pw"
                    type={showConfirm ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleUpdate()}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="w-full pl-4 pr-11 py-2.5 rounded-xl border text-base"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-lg"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {showConfirm ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-[14px]" role="alert" style={{ color: "var(--danger)" }}>
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleUpdate}
                disabled={saving || !password || !confirm}
                className="w-full py-2.5 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60"
              >
                {saving ? "Updating password…" : "Update password"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
