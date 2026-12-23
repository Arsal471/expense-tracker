import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { removePhoto, savePhoto, saveSettings, usePhoto, useSettings } from "../data/settings";
import { CURRENCIES } from "../utils/currency";
import { compressPhoto } from "../utils/image";
import { formatPhone, isPhone } from "../utils/khata";
import { NOTIFY_TYPES, notifyPrefs } from "../utils/notifications";
import { getAuthError } from "../utils/authErrors";
import { stopPush } from "../utils/push";
import LanguageSwitch from "../components/LanguageSwitch";
import { showDone } from "../utils/notice";
import Icon from "../components/Icon";
import { cardClass, inputClass, labelClass, pillClass, primaryButton, secondaryButton } from "../constants/styles";
import { ask } from "../utils/ask";
import { t, ltr } from "../i18n";
import Loading from "../components/Loading";

// 👤 The user: photo, name, phone, password, preferences, log out
function ProfilePage() {
  const { user } = useAuth();
  const settings = useSettings(user);
  if (settings.loading) return <Loading />;
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Photo user={user} />
      <PersonalInfo key={settings.phone} user={user} phone={settings.phone} />
      <Password user={user} />
      <Notifications uid={user.uid} saved={settings.saved} />
      <Preferences uid={user.uid} currency={settings.saved.currency || "PKR"} />
      <Link to="/settings" className={cardClass + " flex items-center gap-3 font-semibold"}>
        <Icon name="gear" className="text-xl" /> {t("Business settings, PIN lock and backup")}
      </Link>
      <Logout />
    </div>
  );
}

const Title = ({ children }) => <h2 className="mb-3 text-lg font-bold tracking-tight">{children}</h2>;
const Note = ({ message }) =>
  message && <p role="status" className={"mt-2 text-sm " + (message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>{message.text}</p>;

function Photo({ user }) {
  const photo = usePhoto(user.uid);
  const camera = useRef(null);
  const gallery = useRef(null);
  const [message, setMessage] = useState(null);
  const name = user.displayName || user.email;

  async function choose(e) {
    const [file] = e.target.files;
    e.target.value = "";
    if (!file) return;
    setMessage(null);
    try {
      savePhoto(user.uid, await compressPhoto(file));
    } catch (err) {
      setMessage({ text: t(err.message) });
    }
  }

  return (
    <section className="flex flex-col items-center text-center">
      {photo ? (
        <img src={photo} alt={t("Your photo")} className="h-28 w-28 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="grid h-28 w-28 place-items-center rounded-full bg-indigo-100 text-4xl font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">{name[0]}</span>
      )}
      <p className="mt-3 text-xl font-bold break-words">{name}</p>
      <p className="text-sm break-all text-slate-500 dark:text-slate-400">{ltr(user.email)}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button onClick={() => camera.current.click()} className={secondaryButton + " min-h-11"}>{t("Take photo")}</button>
        <button onClick={() => gallery.current.click()} className={secondaryButton + " min-h-11"}>{t("Choose from gallery")}</button>
        {photo && <button onClick={async () => (await ask({ text: t("Remove your photo?"), yes: t("Remove") })) && removePhoto(user.uid)} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">{t("Remove photo")}</button>}
      </div>
      <input ref={camera} type="file" accept="image/*" capture="user" onChange={choose} className="hidden" />
      <input ref={gallery} type="file" accept="image/*" onChange={choose} className="hidden" />
      <Note message={message} />
    </section>
  );
}

function PersonalInfo({ user, phone: savedPhone }) {
  const { updateName } = useAuth();
  const [name, setName] = useState(user.displayName || "");
  const [phone, setPhone] = useState(savedPhone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return setMessage({ text: t("Name is required") });
    if (phone.trim() && !isPhone(phone)) return setMessage({ text: t("Check the mobile number, e.g. 0300-1234567 or +92 300 1234567") });
    setBusy(true);
    try {
      if (name.trim() !== user.displayName) await updateName(name.trim());
      if (formatPhone(phone) !== savedPhone) saveSettings(user.uid, { phone: formatPhone(phone) });
      setMessage(null);
      showDone(t("Saved"));
    } catch (err) {
      setMessage({ text: t(getAuthError(err)) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cardClass}>
      <Title>{t("Personal info")}</Title>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className={labelClass} htmlFor="profile-name">{t("Name")}</label>
          <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="profile-phone">{t("Mobile number")}</label>
          <input id="profile-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="03xx-xxxxxxx" className={inputClass} />
        </div>
        <button disabled={busy} className={primaryButton + " min-h-11 disabled:opacity-50"}>{busy ? t("Please wait...") : t("Save")}</button>
        <Note message={message} />
      </form>
    </section>
  );
}

function Password({ user }) {
  const { changePassword } = useAuth();
  const blank = { current: "", next: "", again: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const hasPassword = user.providerData.some((p) => p.providerId === "password");

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.next.length < 6) return setMessage({ text: t("Password must be at least 6 characters") });
    if (form.next !== form.again) return setMessage({ text: t("The two new passwords don't match") });
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(form.current, form.next);
      setForm(blank);
      setMessage({ text: t("Password changed"), ok: true });
    } catch (err) {
      const wrong = err.code === "auth/invalid-credential" || err.code === "auth/wrong-password";
      setMessage({ text: wrong ? t("The current password is wrong") : t(getAuthError(err)) });
    } finally {
      setBusy(false);
    }
  }

  const field = (name, label, autoComplete) => (
    <div>
      <label className={labelClass} htmlFor={"password-" + name}>{label}</label>
      <input id={"password-" + name} type="password" required autoComplete={autoComplete} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} className={inputClass} />
    </div>
  );

  return (
    <section className={cardClass}>
      <Title>{t("Change password")}</Title>
      {hasPassword ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          {field("current", t("Current password"), "current-password")}
          {field("next", t("New password"), "new-password")}
          {field("again", t("New password again"), "new-password")}
          <button disabled={busy} className={primaryButton + " min-h-11 disabled:opacity-50"}>{busy ? t("Please wait...") : t("Change password")}</button>
          <Note message={message} />
        </form>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300">{t("You log in with Google, so there is no password here. Change it in your Google account.")}</p>
      )}
    </section>
  );
}

function Switch({ label, on, onChange }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-7 w-12 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 after:absolute after:start-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:after:start-6 dark:bg-slate-700" />
    </label>
  );
}

function Notifications({ uid, saved }) {
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const prefs = notifyPrefs(saved);
  const onPhone = Boolean(saved.notifications) && permission === "granted";
  const save = (data) => saveSettings(uid, data);
  const section = useRef(null);

  // "/profile#notifications" comes from the Notifications page
  useEffect(() => {
    if (window.location.hash === "#notifications") section.current.scrollIntoView();
  }, []);

  async function togglePhone(on) {
    if (!on) {
      stopPush();
      return save({ notifications: false });
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") save({ notifications: true });
  }

  function toggleType(type, on) {
    if (type === "khata" && !on) stopPush(); // push messages are only about shared khatas
    save({ notify: { ...prefs, [type]: on } });
  }

  return (
    <section ref={section} className={cardClass + " scroll-mt-4"}>
      <Title>{t("Notifications")}</Title>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Object.entries(NOTIFY_TYPES).map(([type, label]) => <Switch key={type} label={t(label)} on={prefs[type]} onChange={(on) => toggleType(type, on)} />)}
        {permission === "unsupported" ? (
          <p className="py-3 text-sm text-slate-500 dark:text-slate-400">{t("This browser doesn't support notifications. On iPhone, add the app to the Home Screen first.")}</p>
        ) : permission === "denied" ? (
          <p className="py-3 text-sm text-rose-600 dark:text-rose-400">{t("Notifications are blocked. Allow them for this site in your browser settings, then try again.")}</p>
        ) : (
          <Switch label={t("Also show them on this phone, outside the app")} on={onPhone} onChange={togglePhone} />
        )}
      </div>
    </section>
  );
}

function Preferences({ uid, currency }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <section className={cardClass}>
      <Title>{t("App")}</Title>
      <div className="space-y-4">
        <div>
          <p className={labelClass}>{t("Theme")}</p>
          <div className="flex gap-2">
            {["light", "dark"].map((mode) => (
              <button key={mode} aria-pressed={theme === mode} onClick={() => theme !== mode && toggleTheme()} className={pillClass(theme === mode) + " min-h-11 px-5"}>{mode === "light" ? t("Light") : t("Dark")}</button>
            ))}
          </div>
        </div>
        <div>
          <label className={labelClass} htmlFor="currency">{t("Default currency")}</label>
          {/* BackgroundJobs sees the new value and reloads the app with it */}
          <select id="currency" value={currency} onChange={(e) => saveSettings(uid, { currency: e.target.value })} className={inputClass}>
            {Object.entries(CURRENCIES).map(([code, { name }]) => <option key={code} value={code}>{code} · {t(name)}</option>)}
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("Only the sign changes. Amounts are not converted.")}</p>
        </div>
        <div>
          <p className={labelClass}>Language / زبان</p>
          <LanguageSwitch />
        </div>
      </div>
    </section>
  );
}

function Logout() {
  const { logout } = useAuth();
  return (
    <button onClick={logout} className="min-h-11 w-full rounded-xl bg-rose-50 text-sm font-semibold text-rose-600 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-400">
      <Icon name="logout" /> {t("Log out")}
    </button>
  );
}

export default ProfilePage;
