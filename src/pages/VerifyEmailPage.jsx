import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { getAuthError } from "../utils/authErrors";
import { primaryButton, secondaryButton, cardClass } from "../constants/styles";
import Icon from "../components/Icon";
import { t, ltr } from "../i18n";

const COOLDOWN = 60; // seconds before "Resend" can be clicked again
const STEPS = [t("Open your email. Look in the spam folder too."), t("Tap the link in our email."), t("Come back here and tap the button below.")];

function VerifyEmailPage() {
  const { user, resendVerification, reloadUser, logout } = useAuth();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // ⏱️ Count down once per second while cooldown > 0
  useEffect(() => {
    if (cooldown === 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id); // 🧹 cleanup
  }, [cooldown]);

  // 🔄 When the user comes back to this tab (after clicking the link in their inbox),
  // quietly check whether the email is verified now.
  useEffect(() => {
    function handleFocus() {
      reloadUser().catch(() => {});
    }
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [reloadUser]);

  async function handleCheck() {
    setError("");
    setMessage("");
    setChecking(true);
    try {
      const verified = await reloadUser();
      // If verified, ProtectedRoute re-renders and shows the tracker automatically
      if (!verified) setError(t("Not verified yet — click the link in your email first."));
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    setError("");
    setMessage("");
    try {
      await resendVerification();
      setMessage(t("New verification email sent. Check your inbox (and spam folder)."));
      setCooldown(COOLDOWN);
    } catch (err) {
      setError(getAuthError(err));
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h2 className="text-[26px] font-bold tracking-tight">{t("Verify your email")}</h2>
      <p className="text-slate-500 dark:text-slate-400">{t("One last step. It keeps your khata safe.")}</p>

      <div className={cardClass + " mt-4"}>
        <p className="flex items-center gap-3">
          <Icon name="mail" className="text-2xl text-indigo-600 dark:text-indigo-300" />
          <span className="min-w-0">
            <span className="block text-sm text-slate-500 dark:text-slate-400">{t("We sent a verification link to")}</span>
            <span className="block font-semibold break-all">{ltr(user.email)}</span>
          </span>
        </p>
        <ol className="mt-4 space-y-3">
          {STEPS.map((text, i) => (
            <li key={text} className="flex items-center gap-3">
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-600 dark:bg-slate-800 dark:text-indigo-200">{i + 1}</span>
              {text}
            </li>
          ))}
        </ol>

        {message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{t(message)}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{t(error)}</p>}

        <div className="mt-5 grid gap-2.5">
          <button onClick={handleCheck} disabled={checking} className={primaryButton + " min-h-11 text-base! disabled:opacity-60"}>
            {checking ? t("Checking...") : t("I've verified my email")}
          </button>
          <button onClick={handleResend} disabled={cooldown > 0} className={secondaryButton + " min-h-11 disabled:cursor-not-allowed disabled:opacity-60"}>
            {cooldown > 0 ? t("Resend email in {0}s", cooldown) : t("Resend verification email")}
          </button>
        </div>
      </div>

      <button onClick={logout} className="mt-3 min-h-11 w-full text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
        {t("Wrong email? Log out and sign up again")}
      </button>
    </div>
  );
}

export default VerifyEmailPage;
