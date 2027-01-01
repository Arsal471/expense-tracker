import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAuthError } from "../utils/authErrors";
import { FieldError } from "../components/AmountPad";
import LanguageSwitch from "../components/LanguageSwitch";
import Loading from "../components/Loading";
import { inputClass, labelClass, primaryButton, cardClass } from "../constants/styles";
import { pendingInvite } from "../utils/invite";
import { guideSeen } from "../utils/tips";
import { t } from "../i18n";

const linkClass = "min-h-11 font-semibold text-indigo-600 hover:underline dark:text-indigo-300";
const EMAIL_ERRORS = ["auth/email-already-in-use", "auth/invalid-email", "auth/missing-email"];

// 🔑 Log in, or make an account ("/login?new=1")
function LoginPage() {
  const { user, loading, login, signup, loginWithGoogle, resetPassword } = useAuth();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({}); // { name, email, password } under a field, { all } above the button
  const [info, setInfo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false); // prevents double submits

  // Already logged in? Go straight to the app
  if (user) return <Navigate to={pendingInvite() || "/"} replace />;
  if (loading) return <Loading text={t("Checking...")} />;
  // First time on this phone: the guide comes first. Someone with an invitation goes straight on
  if (!guideSeen() && !pendingInvite()) return <Navigate to="/guide" replace />;

  const isSignup = params.has("new");

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "", all: "" });
  }

  function switchMode() {
    setParams(isSignup ? {} : { new: "1" }, { replace: true });
    setErrors({});
    setInfo("");
  }

  // Runs one request to Firebase and shows what went wrong, if anything
  async function run(work) {
    setErrors({});
    setInfo("");
    setBusy(true);
    try {
      await work();
      // ✅ after a login AuthContext sets the user and the <Navigate> above redirects
    } catch (err) {
      setErrors({ [EMAIL_ERRORS.includes(err.code) ? "email" : "all"]: t(getAuthError(err)) });
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const wrong = {};
    if (isSignup && !name) wrong.name = t("Name is required");
    if (!email) wrong.email = t("Email is required");
    if (form.password.length < 6) wrong.password = form.password ? t("Password must be at least 6 characters") : t("Password is required");
    const [first] = Object.keys(wrong);
    if (first) {
      setErrors(wrong);
      e.target.elements[first].focus();
      return;
    }
    run(() => (isSignup ? signup(name, email, form.password) : login(email, form.password)));
  }

  function handleForgot() {
    const email = form.email.trim();
    if (!email) return setErrors({ email: t("Write your email here first, then tap Forgot password again") });
    run(async () => {
      await resetPassword(email).catch((err) => {
        if (err.code !== "auth/user-not-found") throw err; // the same answer, so nobody can find out who has an account
      });
      setInfo(t("If this email has an account, we sent a link. Check your inbox (and spam folder)."));
    });
  }

  const field = (name, label, input) => (
    <div>
      <label className={labelClass} htmlFor={name}>{label}</label>
      <input id={name} name={name} value={form[name]} onChange={handleChange} aria-invalid={Boolean(errors[name])} {...input} className={inputClass + " min-h-11 " + (name === "password" ? "pe-20!" : "")} />
      <FieldError text={errors[name]} />
    </div>
  );

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-5"><LanguageSwitch /></div>
      <h2 className="text-[26px] font-bold tracking-tight">{isSignup ? t("Create an account") : t("Welcome back")}</h2>
      <p className="mb-4 text-slate-500 dark:text-slate-400">{isSignup ? t("Free, and it takes one minute.") : t("Log in to see your khata.")}</p>

      <div className={cardClass}>
        <button
          onClick={() => run(loginWithGoogle)}
          disabled={busy}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <GoogleIcon /> {isSignup ? t("Sign up with Google") : t("Log in with Google")}
        </button>

        <div className="my-4 flex items-center gap-3 text-[13px] text-slate-500 dark:text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" /> {t("or with email")}
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          {isSignup && field("name", t("Name"), { placeholder: t("Your name"), autoComplete: "name" })}
          {field("email", t("Email"), { type: "email", dir: "ltr", placeholder: "you@example.com", autoComplete: "email" })}
          <div className="relative">
            {field("password", t("Password"), { type: showPassword ? "text" : "password", dir: "ltr", autoComplete: isSignup ? "new-password" : "current-password" })}
            {/* the field is always left-to-right, so its end is on the right in Urdu too */}
            <button type="button" aria-pressed={showPassword} aria-controls="password" onClick={() => setShowPassword(!showPassword)} className="absolute top-6 right-1 h-11 px-3 text-sm font-semibold text-indigo-600 dark:text-indigo-300">
              {showPassword ? t("Hide") : t("Show")}
            </button>
            {isSignup && !errors.password && <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{t("At least 6 letters or numbers")}</p>}
          </div>

          <FieldError text={errors.all} />
          {info && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{info}</p>}

          <button type="submit" disabled={busy} className={primaryButton + " min-h-11 w-full text-base! disabled:opacity-60"}>
            {busy ? t("Please wait...") : isSignup ? t("Create Account") : t("Log In")}
          </button>
          {!isSignup && <button type="button" onClick={handleForgot} disabled={busy} className={linkClass + " -my-1 text-sm"}>{t("Forgot password?")}</button>}
        </form>
      </div>

      <p className="mt-3 text-center text-slate-600 dark:text-slate-300">
        {isSignup ? t("Already have an account?") : t("Don't have an account?")}{" "}
        <button onClick={switchMode} disabled={busy} className={linkClass + " px-1"}>{isSignup ? t("Log in") : t("Sign up")}</button>
      </p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default LoginPage;
