import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { checkPin, hasPin, removePin } from "../utils/pin";
import Logo from "./Logo";
import PinInput from "./PinInput";
import { ask } from "../utils/ask";
import { t } from "../i18n";

const AWAY_MS = 60_000; // lock again after 1 minute in the background (a quick WhatsApp trip doesn't lock)

// 🔒 Shows the PIN screen instead of the app, if this user set a PIN on this device
function LockGate({ children }) {
  const { user } = useAuth();
  return user ? <Gate key={user.uid} uid={user.uid}>{children}</Gate> : children;
}

function Gate({ uid, children }) {
  const [locked, setLocked] = useState(() => hasPin(uid));
  const [opened, setOpened] = useState(!locked); // unlocked at least once: keep the page, so a half-filled form survives
  const leftAt = useRef(0);

  useEffect(() => {
    function handle() {
      if (document.hidden) leftAt.current = Date.now();
      else if (leftAt.current && Date.now() - leftAt.current > AWAY_MS && hasPin(uid)) setLocked(true);
    }
    document.addEventListener("visibilitychange", handle);
    return () => document.removeEventListener("visibilitychange", handle);
  }, [uid]);

  return (
    <>
      {locked && <LockScreen uid={uid} onUnlock={() => { setLocked(false); setOpened(true); }} />}
      {opened && <div hidden={locked}>{children}</div>}
    </>
  );
}

function LockScreen({ uid, onUnlock }) {
  const { logout } = useAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleChange(value) {
    setPin(value);
    if (value.length < 4) return;
    setBusy(true);
    const result = await checkPin(uid, value);
    setBusy(false);
    if (result.ok) return onUnlock();
    setPin("");
    setError(result.wait ? t("Wrong PIN too many times. Try again in {0} seconds.", result.wait) : t("Wrong PIN. Try again."));
  }

  async function handleForgot() {
    if (!(await ask({ text: t("Log out and remove the PIN? You need internet and your email or Google account to log in again."), yes: t("Log out") }))) return;
    await logout();
    removePin(uid);
  }

  return (
    <main className="mx-auto max-w-xs pt-16 text-center">
      <div className="mb-4 flex justify-center"><Logo /></div>
      <h1 className="mb-6 text-xl font-bold">{t("Expense Tracker is locked")}</h1>
      <PinInput id="unlock-pin" label={t("Enter your PIN")} value={pin} onChange={handleChange} readOnly={busy} autoFocus />
      {error && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">{t(error)}</p>}
      <button onClick={handleForgot} className="mt-6 min-h-11 px-3 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
        {t("Forgot PIN?")}
      </button>
    </main>
  );
}

export default LockGate;
