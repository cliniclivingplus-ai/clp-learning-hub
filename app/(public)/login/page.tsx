"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Mosaic from "@/components/Mosaic";
import { Eye, EyeSlash, EnvelopeSimple, Key, ArrowLeft, CheckCircle } from "@phosphor-icons/react";

type LoginMode = "password" | "otp" | "forgot";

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

  const [mode, setMode] = useState<LoginMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Email OTP / Forgot password state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const routeByRole = async (userId: string) => {
    const { data: patient } = await supabase
      .from("patients")
      .select("role")
      .eq("auth_user_id", userId)
      .maybeSingle();
    const destination =
      patient?.role === "admin"
        ? "/admin"
        : patient?.role === "instructor"
          ? "/instructor"
          : "/my-learning";
    router.push(destination);
    router.refresh();
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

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

    // Handle Supabase implicit invite / magic-link / recovery redirect (#access_token=...)
    if (window.location.hash && window.location.hash.includes("access_token=")) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const access_token = hashParams.get("access_token");
      const refresh_token = hashParams.get("refresh_token");
      const hashType = hashParams.get("type");
      if (access_token && refresh_token) {
        setLoading(true);
        supabase.auth.setSession({ access_token, refresh_token }).then(async ({ data, error: sessErr }) => {
          if (sessErr || !data.user) {
            setLoading(false);
            setError("That sign-in link has expired. Please request a new one.");
            return;
          }
          if (hashType === "recovery") {
            router.replace("/reset-password");
            return;
          }
          await routeByRole(data.user.id);
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (next: LoginMode) => {
    setMode(next);
    setError("");
    setInfo("");
    setOtpSent(false);
    setOtpCode("");
    setResetSent(false);
    setRecoveryCode("");
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError("");
    setInfo("");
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

  const handlePasswordLogin = async () => {
    if (!email.trim() || !password) return;
    setLoading(true);
    setError("");
    setInfo("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setLoading(false);
      setError("Incorrect email or password. Please try again.");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    setLoading(false);
    if (!user) return;
    await routeByRole(user.id);
  };

  const handleSendOtp = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setInfo("");

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);

    if (error) {
      setError(
        error.message.toLowerCase().includes("signups not allowed")
          ? "No account found with that email. Contact your CLP care team."
          : error.message
      );
      return;
    }

    setOtpSent(true);
    setCooldown(30);
    setInfo(`We sent a login code and 1-click link to ${email.trim()}.`);
  };

  const handleVerifyOtp = async () => {
    const cleanCode = otpCode.replace(/\s+/g, "");
    if (!email.trim() || cleanCode.length < 6) return;
    setLoading(true);
    setError("");

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: cleanCode,
      type: "email",
    });

    if (error || !data.user) {
      setLoading(false);
      setError("Invalid or expired code. Please check your email or request a new code.");
      return;
    }

    setLoading(false);
    await routeByRole(data.user.id);
  };

  const handleSendReset = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setInfo("");

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);

    if (error) {
      setError(error.message || "Could not send password reset email.");
      return;
    }

    setResetSent(true);
    setCooldown(30);
    setInfo(`Reset link & code sent to ${email.trim()}. Check your inbox (and spam folder).`);
  };

  const handleVerifyRecoveryCode = async () => {
    const cleanCode = recoveryCode.replace(/\s+/g, "");
    if (!email.trim() || cleanCode.length < 6) return;
    setLoading(true);
    setError("");

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: cleanCode,
      type: "recovery",
    });
    setLoading(false);

    if (error || !data.session) {
      setError("Invalid or expired recovery code. Try clicking the link in the email or resend.");
      return;
    }

    router.push("/reset-password");
  };

  const inputStyle = {
    borderColor: "var(--border)",
    background: "var(--background)",
    color: "var(--foreground)",
  };

  return (
    <div className="page-width flex items-center justify-center min-h-[calc(100dvh-9rem)] py-10">
      <div className="card w-full max-w-4xl p-2 grid lg:grid-cols-2">
        <Mosaic className="hidden lg:grid content-center" />
        <div className="w-full max-w-sm mx-auto px-4 sm:px-6 py-8 lg:py-10">
          {mode === "forgot" ? (
            <>
              <button
                type="button"
                onClick={() => switchMode("password")}
                className="text-[13px] font-bold inline-flex items-center gap-1.5 mb-4"
                style={{ color: "var(--primary)" }}
              >
                <ArrowLeft size={14} weight="bold" /> Back to Sign in
              </button>
              <h1 className="text-[1.65rem] mb-1.5">Reset your password</h1>
              <p className="text-[14px] mb-5" style={{ color: "var(--foreground-secondary)" }}>
                Enter your account email and we'll send you a reset link and verification code.
              </p>

              <div className="mb-4">
                <label htmlFor="reset-email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                  Email address
                </label>
                <input
                  id="reset-email"
                  autoComplete="email"
                  type="email"
                  value={email}
                  disabled={resetSent}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !resetSent && handleSendReset()}
                  placeholder="your@email.com"
                  className="w-full px-4 py-2.5 rounded-xl border text-base disabled:opacity-70"
                  style={inputStyle}
                />
              </div>

              {info && (
                <div
                  className="text-[13px] px-3.5 py-2.5 rounded-xl mb-4 flex items-start gap-2"
                  style={{ background: "var(--success-light)", color: "var(--success)" }}
                >
                  <CheckCircle size={16} weight="fill" className="flex-shrink-0 mt-0.5" />
                  <span>{info}</span>
                </div>
              )}

              {resetSent && (
                <div className="mb-4">
                  <label htmlFor="recovery-code" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                    Have a 6-digit code in the email? <span className="font-normal" style={{ color: "var(--foreground-muted)" }}>(optional)</span>
                  </label>
                  <input
                    id="recovery-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.replace(/[^0-9]/g, ""))}
                    onKeyDown={(e) => e.key === "Enter" && handleVerifyRecoveryCode()}
                    placeholder="123456"
                    className="w-full px-4 py-2.5 rounded-xl border text-base tracking-[0.25em] font-mono text-center"
                    style={inputStyle}
                  />
                </div>
              )}

              {error && (
                <p className="text-[14px] mb-3" role="alert" style={{ color: "var(--danger)" }}>
                  {error}
                </p>
              )}

              {!resetSent ? (
                <button
                  type="button"
                  onClick={handleSendReset}
                  disabled={loading || !email.trim()}
                  className="w-full py-2.5 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60"
                >
                  {loading ? "Sending…" : "Send reset link & code"}
                </button>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleVerifyRecoveryCode}
                    disabled={loading || recoveryCode.length < 6}
                    className="w-full py-2.5 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60"
                  >
                    {loading ? "Verifying…" : "Verify code & set new password"}
                  </button>
                  <div className="flex items-center justify-between text-[13px] pt-1">
                    <button
                      type="button"
                      onClick={() => { setResetSent(false); setRecoveryCode(""); setInfo(""); setError(""); }}
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      Change email
                    </button>
                    <button
                      type="button"
                      onClick={handleSendReset}
                      disabled={cooldown > 0 || loading}
                      className="font-bold disabled:opacity-50"
                      style={{ color: "var(--primary)" }}
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <h1 className="text-[1.75rem] mb-1.5">Welcome back</h1>
              <p className="text-[15px] mb-5" style={{ color: "var(--foreground-secondary)" }}>
                Sign in to continue your learning journey.
              </p>

              {/* Google OAuth */}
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

              <div className="flex items-center gap-3 my-4">
                <div className="h-px flex-1" style={{ background: "var(--border)" }} />
                <span className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>or</span>
                <div className="h-px flex-1" style={{ background: "var(--border)" }} />
              </div>

              {/* Password vs Email Code switcher */}
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-xl mb-5 border"
                style={{ background: "var(--background)", borderColor: "var(--border)" }}
              >
                <button
                  type="button"
                  onClick={() => switchMode("password")}
                  className="py-1.5 rounded-lg text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  style={
                    mode === "password"
                      ? { background: "var(--card)", color: "var(--primary)", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }
                      : { color: "var(--foreground-muted)" }
                  }
                >
                  <Key size={14} weight="bold" /> Password
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("otp")}
                  className="py-1.5 rounded-lg text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  style={
                    mode === "otp"
                      ? { background: "var(--card)", color: "var(--primary)", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }
                      : { color: "var(--foreground-muted)" }
                  }
                >
                  <EnvelopeSimple size={14} weight="bold" /> Email code
                </button>
              </div>

              <div className="mb-4">
                <label htmlFor="email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                  Email address
                </label>
                <input
                  id="email"
                  autoComplete="email"
                  type="email"
                  value={email}
                  disabled={mode === "otp" && otpSent}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      if (mode === "password") handlePasswordLogin();
                      else if (!otpSent) handleSendOtp();
                    }
                  }}
                  placeholder="your@email.com"
                  className="w-full px-4 py-2.5 rounded-xl border text-base disabled:opacity-70"
                  style={inputStyle}
                />
              </div>

              {mode === "password" ? (
                <>
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="block text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="text-[13px] font-semibold hover:underline"
                        style={{ color: "var(--primary)" }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="password"
                        autoComplete="current-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handlePasswordLogin()}
                        placeholder="••••••••"
                        className="w-full pl-4 pr-11 py-2.5 rounded-xl border text-base"
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-lg"
                        style={{ color: "var(--foreground-muted)" }}
                      >
                        {showPassword ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
                      </button>
                    </div>
                  </div>

                  {error && <p className="text-[14px] mb-3" role="alert" style={{ color: "var(--danger)" }}>{error}</p>}

                  <button
                    type="button"
                    onClick={handlePasswordLogin}
                    disabled={loading || googleLoading || !email.trim() || !password}
                    className="w-full py-2.5 mt-1 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? "Signing in..." : "Sign in"}
                  </button>
                </>
              ) : (
                <>
                  {info && (
                    <div
                      className="text-[13px] px-3.5 py-2.5 rounded-xl mb-4 flex items-start gap-2"
                      style={{ background: "var(--success-light)", color: "var(--success)" }}
                    >
                      <CheckCircle size={16} weight="fill" className="flex-shrink-0 mt-0.5" />
                      <span>{info}</span>
                    </div>
                  )}

                  {otpSent && (
                    <div className="mb-4">
                      <label htmlFor="otp-code" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                        Enter 6-digit code
                      </label>
                      <input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={8}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                        onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
                        placeholder="123456"
                        className="w-full px-4 py-2.5 rounded-xl border text-base tracking-[0.25em] font-mono text-center"
                        style={inputStyle}
                      />
                    </div>
                  )}

                  {error && <p className="text-[14px] mb-3" role="alert" style={{ color: "var(--danger)" }}>{error}</p>}

                  {!otpSent ? (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={loading || googleLoading || !email.trim()}
                      className="w-full py-2.5 mt-1 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {loading ? "Sending code..." : "Send login code"}
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={loading || otpCode.length < 6}
                        className="w-full py-2.5 rounded-xl text-[15px] font-bold primary-gradient disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {loading ? "Verifying..." : "Verify & sign in"}
                      </button>
                      <div className="flex items-center justify-between text-[13px] pt-1">
                        <button
                          type="button"
                          onClick={() => { setOtpSent(false); setOtpCode(""); setInfo(""); setError(""); }}
                          style={{ color: "var(--foreground-muted)" }}
                        >
                          Change email
                        </button>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={cooldown > 0 || loading}
                          className="font-bold disabled:opacity-50"
                          style={{ color: "var(--primary)" }}
                        >
                          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              <p className="text-sm mt-5" style={{ color: "var(--foreground-muted)" }}>
                No account yet? Contact your CLP care team.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
