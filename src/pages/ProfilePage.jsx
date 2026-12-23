import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Icon from "../components/Icon";
import { OptionList } from "../components/KhataActions";
import LanguageSwitch from "../components/LanguageSwitch";
import Loading from "../components/Loading";
import { NameSheet, NotificationsSheet, PasswordSheet, PhotoSheet, PinSheet, ReminderSheet, ShopSheet } from "../components/ProfileSheets";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useTheme } from "../context/ThemeContext";
import { isDefaultTemplate, saveSettings, usePhoto, useSettings } from "../data/settings";
import { ask } from "../utils/ask";
import { CURRENCIES } from "../utils/currency";
import { showDone, showNotice } from "../utils/notice";
import { NOTIFY_TYPES, notifyPrefs } from "../utils/notifications";
import { hasPin } from "../utils/pin";
import { showTipsAgain } from "../utils/tips";
import { cardClass, inputClass, pillClass } from "../constants/styles";
import { t, ltr } from "../i18n";

// 👤 Profile and settings in one list. A row says what it is and what is set now; a tap opens a small form (ProfileSheets.jsx)
function ProfilePage() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const settings = useSettings(user);
  const photo = usePhoto(user.uid);
  const { hash } = useLocation(); // "/profile#notifications" comes from the Notifications page
  const navigate = useNavigate();
  const [opened, setSheet] = useState(null); // null | "photo" | "name" | "password" | "shop" | "reminder" | "notifications" | "pin"

  if (settings.loading) return <Loading />;

  const uid = user.uid;
  const sheet = opened || (hash === "#notifications" ? "notifications" : null);
  function close() {
    setSheet(null);
    if (hash) navigate("/profile", { replace: true });
  }

  const name = user.displayName || user.email;
  const hasPassword = user.providerData.some((p) => p.providerId === "password");
  const prefs = notifyPrefs(settings.saved);
  const types = Object.keys(NOTIFY_TYPES);
  const on = types.filter((type) => prefs[type]).length;

  async function handleLogout() {
    if (await ask({ text: t("Log out of the app?"), detail: t("Your khata stays safe. Log in again to see it."), yes: t("Log out") })) logout();
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-[26px] font-bold tracking-tight">{t("Profile and settings")}</h1>

      <section className={cardClass + " flex items-center gap-4"}>
        <button onClick={() => setSheet("photo")} aria-label={t("Change your photo")} className="relative shrink-0">
          {photo ? (
            <img src={photo} alt="" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">{name[0]}</span>
          )}
          <span className="absolute -end-1 -bottom-1 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-indigo-600 text-xs text-white dark:border-slate-900"><Icon name="edit" /></span>
        </button>
        <div className="min-w-0">
          <p className="text-lg font-bold break-words">{name}</p>
          <p className="text-sm break-all text-slate-500 dark:text-slate-400">{ltr(user.email)}</p>
        </div>
      </section>

      <Group title={t("You")}>
        <Row icon="user" label={t("Name and mobile number")} value={ltr(settings.phone) || t("No mobile number yet")} onClick={() => setSheet("name")} />
        {hasPassword ? (
          <Row icon="edit" label={t("Change password")} onClick={() => setSheet("password")} />
        ) : (
          <li className="py-3 text-sm text-slate-600 dark:text-slate-300">{t("You log in with Google, so there is no password here. Change it in your Google account.")}</li>
        )}
      </Group>

      <Group title={t("Your shop")}>
        <Row icon="book" label={t("Shop name and payment details")} value={settings.businessName} onClick={() => setSheet("shop")} />
        <Row icon="whatsapp" label={t("Reminder message")} value={isDefaultTemplate(settings.saved.reminderTemplate) ? t("The app's own message") : t("Your own message")} onClick={() => setSheet("reminder")} />
      </Group>

      <Group title={t("App")}>
        <li className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2">
          <span className="font-semibold">Language / زبان</span>
          <LanguageSwitch />
        </li>
        <li className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2">
          <span className="font-semibold">{t("Theme")}</span>
          <span className="flex gap-2">
            {["light", "dark"].map((mode) => (
              <button key={mode} aria-pressed={theme === mode} onClick={() => theme !== mode && toggleTheme()} className={pillClass(theme === mode)}><Icon name={mode === "light" ? "sun" : "moon"} /> {mode === "light" ? t("Light") : t("Dark")}</button>
            ))}
          </span>
        </li>
        <li className="py-2">
          <label className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            {t("Currency")}
            {/* BackgroundJobs sees the new value and reloads the app with it */}
            <select value={settings.saved.currency || "PKR"} onChange={(e) => saveSettings(uid, { currency: e.target.value })} className={inputClass + " w-auto! max-w-full min-h-10 py-1.5! text-sm!"}>
              {Object.entries(CURRENCIES).map(([code, { name }]) => <option key={code} value={code}>{code} · {t(name)}</option>)}
            </select>
          </label>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{t("Only the sign changes. Amounts are not converted.")}</p>
        </li>
        <Row icon="bell" label={t("Notifications")} value={on === types.length ? t("All on") : on === 0 ? t("All off") : t("{0} of {1} on", on, types.length)} onClick={() => setSheet("notifications")} />
        <Row icon="gear" label={t("PIN lock")} value={hasPin(uid) ? t("On") : t("Off")} onClick={() => setSheet("pin")} />
        <Row icon="book" label={t("How the app works")} value={t("See the guide and the small tips again")} onClick={() => { showTipsAgain(); navigate("/guide"); }} />
      </Group>

      <KhataBackup uid={uid} />

      <button onClick={handleLogout} className="min-h-11 w-full rounded-xl bg-rose-50 text-sm font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300">
        <Icon name="logout" /> {t("Log out")}
      </button>

      {sheet === "photo" && <PhotoSheet uid={uid} photo={photo} onClose={close} />}
      {sheet === "name" && <NameSheet user={user} phone={settings.phone} onClose={close} />}
      {sheet === "password" && <PasswordSheet onClose={close} />}
      {sheet === "shop" && <ShopSheet uid={uid} settings={settings} onClose={close} />}
      {sheet === "reminder" && <ReminderSheet uid={uid} settings={settings} onClose={close} />}
      {sheet === "notifications" && <NotificationsSheet uid={uid} saved={settings.saved} onClose={close} />}
      {sheet === "pin" && <PinSheet uid={uid} onClose={close} />}
    </div>
  );
}

function Group({ title, children }) {
  return (
    <section>
      <h2 className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">{title}</h2>
      <ul className={cardClass + " divide-y divide-slate-200 py-1! dark:divide-slate-800"}>{children}</ul>
    </section>
  );
}

function Row({ icon, label, value, onClick }) {
  return (
    <li>
      <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2 text-start">
        <Icon name={icon} className="text-xl text-indigo-600 dark:text-indigo-300" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          {value && <span className="block truncate text-[13px] text-slate-500 dark:text-slate-400">{value}</span>}
        </span>
        <Icon name="chevron" className="-rotate-90 text-slate-400 rtl:rotate-90 dark:text-slate-500" />
      </button>
    </li>
  );
}

// 💾 Khata backup and restore
function KhataBackup({ uid }) {
  const khata = useKhata();
  const fileInput = useRef(null);
  const [busy, setBusy] = useState(false);

  async function backup() {
    setBusy(true);
    try {
      const { makeKhataBackup } = await import("../utils/khataBackup");
      const file = await makeKhataBackup(uid, khata.items);
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: t("Khata backup") });
        } else throw new Error("no share");
      } catch (err) {
        if (err.name === "AbortError") return;
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      showDone(t("Backup saved"));
    } catch (err) {
      showNotice({ tone: "error", text: t("Could not make the backup: {0}", err.message) });
    } finally {
      setBusy(false);
    }
  }

  async function restore(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!(await ask({ text: t("Restore this backup? Items in it are added or updated. Nothing is deleted."), yes: t("Restore") }))) return;
    setBusy(true);
    try {
      const { restoreKhataBackup } = await import("../utils/khataBackup");
      const count = await restoreKhataBackup(uid, file);
      showDone(t("Restored {0} items", count));
    } catch (err) {
      showNotice({ tone: "error", text: t(err.message) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2 className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">{t("Khata backup")}</h2>
      <div className={cardClass + " py-2!"}>
        <fieldset disabled={busy || khata.loading} className="disabled:opacity-50">
          <OptionList
            options={[
              { icon: "download", title: busy ? t("Working...") : t("Save a backup"), text: t("Saved in the cloud. A backup file is an extra copy."), onClick: backup },
              { icon: "upload", title: t("Restore a backup"), text: t("Adds or updates what is in the file. Nothing is deleted."), onClick: () => fileInput.current.click() },
            ]}
          />
        </fieldset>
        <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{t("Has people, khata, cashbook, shop costs and settings, but not receipt photos. The Personal page has its own backup.")}</p>
        <input ref={fileInput} type="file" accept="application/json,.json" onChange={restore} className="hidden" />
      </div>
    </section>
  );
}

export default ProfilePage;
