import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { api, apiErrorMessage } from "../lib/api.js";
import { useAuth, useToast } from "../context/StoreContext.jsx";
import { inputCls, labelCls } from "../components/ui.jsx";

function strengthOf(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong", "Excellent"];
  return { score, label: labels[score] };
}

export default function Auth({ defaultMode = "login" }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { login, register } = useAuth();

  const initialMode = searchParams.get("mode") || defaultMode || "login";
  const [mode, setMode] = useState(
    ["login", "register", "forgot", "reset"].includes(initialMode) ? initialMode : "login"
  );
  const resetToken = searchParams.get("token") || "";
  const redirect = searchParams.get("redirect") || "/account";

  const [form, setForm] = useState({ username: "", fullName: "", email: "", password: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState("");

  const strength = useMemo(() => strengthOf(form.password), [form.password]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const switchMode = (m) => { setMode(m); setError(""); };

  const validateCommon = () => {
    if (mode !== "forgot" && !form.email.includes("@")) return "Please enter a valid email address.";
    if (mode === "login" && !form.password) return "Please enter your password.";
    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const clientError = validateCommon();
    if (clientError) { setError(clientError); return; }
    setBusy(true);
    try {
      if (mode === "register") {
        if (form.username.trim().length < 3) throw new Error("Username must be at least 3 characters.");
        if (form.password.length < 8) throw new Error("Password must be at least 8 characters.");
        await register({
          username: form.username.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        toast.success("Welcome to Balvaure!");
        navigate(redirect, { replace: true });
      } else if (mode === "login") {
        await login(form.email.trim(), form.password);
        toast.success("Welcome back!");
        navigate(redirect, { replace: true });
      } else if (mode === "forgot") {
        const res = await api.post("/users/forgot-password", { email: form.email.trim() });
        toast.success("If an account exists, a reset link is on its way (valid 15 minutes).");
        if (res.data.data.devResetUrl) setDevResetUrl(res.data.data.devResetUrl);
        setMode("login");
      } else if (mode === "reset") {
        if (!resetToken) throw new Error("Missing reset token. Please request a new reset link.");
        if (form.password.length < 8) throw new Error("Password must be at least 8 characters.");
        if (form.password !== form.confirm) throw new Error("Passwords do not match.");
        await api.post("/users/reset-password", { token: resetToken, password: form.password });
        toast.success("Password reset — please sign in.");
        setMode("login");
        setForm((f) => ({ ...f, password: "", confirm: "" }));
      }
    } catch (err) {
      const msg = err.response ? apiErrorMessage(err) : err.message;
      setError(msg);
    } finally { setBusy(false); }
  };

  const headings = {
    login: ["Welcome back", "Sign in to track orders, wishlist and checkout faster."],
    register: ["Create your account", "Join Balvaure for faster checkout and exclusive offers."],
    forgot: ["Forgot password?", "Enter your account email and we will send a secure reset link (valid 15 minutes)."],
    reset: ["Set a new password", "Choose a strong new password for your account."],
  };

  const passwordField = (label, value, onChange, id) => (
    <div>
      <label className={labelCls} htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={showPw ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder="••••••••"
          className={inputCls}
        />
        <button
          type="button"
          onClick={() => setShowPw((v) => !v)}
          aria-label={showPw ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
        >
          {showPw ? <FaEyeSlash /> : <FaEye />}
        </button>
      </div>
    </div>
  );

  return (
    <main className="mx-auto flex max-w-7xl justify-center px-4 py-14 lg:px-8">
      <div className="w-full max-w-md rounded-3xl border border-line bg-white p-7 shadow-card sm:p-9">
        <h1 className="text-center font-display text-3xl font-bold">{headings[mode][0]}</h1>
        <p className="mt-2 text-center text-sm text-muted">{headings[mode][1]}</p>

        <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
          {mode === "register" && (
            <>
              <div>
                <label className={labelCls} htmlFor="auth-name">Full name</label>
                <input id="auth-name" value={form.fullName} onChange={set("fullName")} autoComplete="name" placeholder="Your full name" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="auth-username">Username</label>
                <input id="auth-username" value={form.username} onChange={set("username")} autoComplete="username" placeholder="e.g. aarav_sharma" className={inputCls} required />
              </div>
            </>
          )}

          {mode !== "reset" && (
            <div>
              <label className={labelCls} htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" className={inputCls} required />
            </div>
          )}

          {(mode === "login" || mode === "register" || mode === "reset") &&
            passwordField(mode === "reset" ? "New password" : "Password", form.password, set("password"), "auth-password")}

          {mode === "reset" && passwordField("Confirm new password", form.confirm, set("confirm"), "auth-confirm")}

          {(mode === "register" || mode === "reset") && form.password && (
            <div aria-live="polite">
              <div className="flex gap-1.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i < strength.score ? (strength.score <= 2 ? "bg-red-400" : strength.score === 3 ? "bg-amber-400" : "bg-green-500") : "bg-beige"}`} />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">Password strength: <span className="font-semibold text-ink">{strength.label}</span> — use 12+ characters with upper/lowercase, a number and a symbol.</p>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>
          )}
          {devResetUrl && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Development mode (no mail server configured):{" "}
              <a href={devResetUrl} className="font-semibold underline">open the reset link</a>
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-white transition hover:bg-accentdark disabled:opacity-50"
          >
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Sign In"
                : mode === "register"
                  ? "Create Account"
                  : mode === "forgot"
                    ? "Send Reset Link"
                    : "Reset Password"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-muted">
          {mode === "login" && (
            <>
              <button onClick={() => switchMode("forgot")} className="font-semibold text-accentdark hover:underline">
                Forgot password?
              </button>
              <p className="mt-3">
                New to Balvaure?{" "}
                <button onClick={() => switchMode("register")} className="font-semibold text-accentdark hover:underline">Create an account</button>
              </p>
            </>
          )}
          {mode === "register" && (
            <p>
              Already have an account?{" "}
              <button onClick={() => switchMode("login")} className="font-semibold text-accentdark hover:underline">Sign in</button>
            </p>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <p>
              <button onClick={() => switchMode("login")} className="font-semibold text-accentdark hover:underline">Back to sign in</button>
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          By continuing you agree to our{" "}
          <Link to="/terms" className="underline">Terms</Link> and{" "}
          <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </div>
    </main>
  );
}
