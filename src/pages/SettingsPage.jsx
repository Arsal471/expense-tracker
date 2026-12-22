import { useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useSettings, saveSettings, DEFAULT_TEMPLATE, fillTemplate } from "../data/settings";
import { useTheme } from "../context/ThemeContext";
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import { hasPin, setPin, checkPin, removePin } from "../utils/pin";
import PinInput from "../components/PinInput";
import Icon from "../components/Icon";

// ⚙️ Business name, phone and the reminder message
function SettingsPage() {
  const { user } = useAuth();
  const settings = useSettings(user);
  if (settings.loading) return <p className="py-20 text-center text-slate-500 dark:text-slate-400">Loading...</p>;
  // key: start the form again once saved values arrive from the cloud
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <SettingsForm key={JSON.stringify(settings.saved)} uid={user.uid} settings={settings} />
      <NotificationSettings uid={user.uid} enabled={Boolean(settings.saved.notifications)} />
      <PinSettings uid={user.uid} />
      <KhataBackup uid={user.uid} />
      <AccountSettings />
    </div>
  );
}

// 👤 Dark mode and logout (on phones the header has no room for them)
function AccountSettings() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  return (
    <section className={cardClass}>
      <h2 className="mb-1 text-lg font-bold tracking-tight">Account</h2>
      <p className="mb-4 text-sm break-words text-slate-500 dark:text-slate-400">Logged in as {user.email}</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={toggleTheme} className={secondaryButton}>
          <Icon name={theme === "light" ? "moon" : "sun"} /> {theme === "light" ? "Dark mode" : "Light mode"}
        </button>
        <button onClick={logout} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
          <Icon name="logout" /> Log out
        </button>
      </div>
    </section>
  );
}

// 🔔 Daily "payments due" notification (shown when the app is opened; no paid push service needed)
function NotificationSettings({ uid, enabled }) {
  const supported = "Notification" in window;
  const [status, setStatus] = useState(supported ? Notification.permission : "unsupported");

  async function toggle() {
    if (enabled) {
      saveSettings(uid, { notifications: false }).catch(console.error);
      return;
    }
    const result = await Notification.requestPermission();
    setStatus(result);
    if (result === "granted") saveSettings(uid, { notifications: true }).catch(console.error);
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-2 text-lg font-bold tracking-tight">Notifications</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
        Once a day, when you open the app, get a notification if any customer payment is due today or overdue.
      </p>
      {status === "unsupported" ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">This browser doesn't support notifications. On iPhone, add the app to the Home Screen first.</p>
      ) : status === "denied" ? (
        <p className="text-sm text-rose-600 dark:text-rose-400">Notifications are blocked. Allow them for this site in your browser settings, then try again.</p>
      ) : (
        <button onClick={toggle} className={enabled ? secondaryButton : primaryButton}>
          {enabled ? "Turn off" : "Turn on notifications"}
        </button>
      )}
      {enabled && status === "granted" && <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">On</p>}
    </section>
  );
}

// 🔒 PIN lock for this device
function PinSettings({ uid }) {
  const [on, setOn] = useState(() => hasPin(uid));
  const [open, setOpen] = useState(false);
  const [pin, setPinText] = useState("");
  const [again, setAgain] = useState("");
  const [message, setMessage] = useState(null); // { text, ok }

  function toggleForm() {
    setOpen(!open);
    setPinText("");
    setAgain("");
    setMessage(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (pin.length < 4) return setMessage({ text: "Enter 4 digits", ok: false });
    if (on) {
      const result = await checkPin(uid, pin);
      if (!result.ok) {
        setPinText("");
        return setMessage({ text: result.wait ? `Try again in ${result.wait} seconds` : "Wrong PIN", ok: false });
      }
      removePin(uid);
    } else {
      if (pin !== again) return setMessage({ text: "The two PINs don't match", ok: false });
      await setPin(uid, pin);
    }
    toggleForm();
    setOn(!on);
    setMessage({ text: on ? "PIN removed" : "PIN is on", ok: true });
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-2 text-lg font-bold tracking-tight">PIN lock</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
        Ask for a 4-digit PIN when the app opens on this device, or after a minute away. Forgot it? Log in again to remove it.
      </p>
      {open ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <PinInput id="pin" label={on ? "Current PIN" : "New PIN"} value={pin} onChange={setPinText} autoFocus />
          {!on && <PinInput id="pin-again" label="New PIN again" value={again} onChange={setAgain} />}
          <div className="flex gap-2">
            <button type="submit" className={primaryButton}>{on ? "Remove PIN" : "Save PIN"}</button>
            <button type="button" onClick={toggleForm} className={secondaryButton}>Cancel</button>
          </div>
        </form>
      ) : (
        <button onClick={toggleForm} className={on ? secondaryButton : primaryButton}>{on ? "Turn off PIN" : "Set a PIN"}</button>
      )}
      {message && <p role="status" className={"mt-2 text-sm " + (message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>{message.text}</p>}
    </section>
  );
}

// 💾 Khata backup & restore
function KhataBackup({ uid }) {
  const fileInput = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { text, ok }

  async function backup() {
    setBusy(true);
    try {
      const { makeKhataBackup } = await import("../utils/khataBackup");
      const file = await makeKhataBackup(uid);
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: "Khata backup" });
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
      setMessage({ text: "Backup saved", ok: true });
    } catch (err) {
      setMessage({ text: "Could not make the backup: " + err.message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function restore(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!confirm("Restore this backup? Items in it are added or updated. Nothing is deleted.")) return;
    setBusy(true);
    try {
      const { restoreKhataBackup } = await import("../utils/khataBackup");
      const count = await restoreKhataBackup(uid, file);
      setMessage({ text: `Restored ${count} items`, ok: true });
    } catch (err) {
      setMessage({ text: err.message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-2 text-lg font-bold tracking-tight">Khata backup</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
        Your data already syncs to the cloud. This saves an extra copy of customers, suppliers, khata, cashbook,
        expenses and settings as a file (receipt photos are not included). Personal entries have their own backup on the Personal tab.
      </p>
      <div className="flex flex-wrap gap-2">
        <button onClick={backup} disabled={busy} className={primaryButton + " disabled:opacity-50"}><Icon name="download" /> Download backup</button>
        <button onClick={() => fileInput.current.click()} disabled={busy} className={secondaryButton + " disabled:opacity-50"}><Icon name="upload" /> Restore</button>
        <input ref={fileInput} type="file" accept="application/json,.json" onChange={restore} className="hidden" />
      </div>
      {busy && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Working...</p>}
      {message && <p className={"mt-2 text-sm " + (message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>{message.text}</p>}
    </section>
  );
}

function SettingsForm({ uid, settings }) {
  const [form, setForm] = useState({
    businessName: settings.businessName,
    businessPhone: settings.businessPhone,
    paymentDetails: settings.paymentDetails,
    reminderTemplate: settings.reminderTemplate,
  });
  const [message, setMessage] = useState("");

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    saveSettings(uid, {
      businessName: form.businessName.trim(),
      businessPhone: form.businessPhone.trim(),
      paymentDetails: form.paymentDetails.trim(),
      reminderTemplate: form.reminderTemplate.trim() || DEFAULT_TEMPLATE,
    }).catch((err) => console.error(err));
    setMessage("Saved");
    setTimeout(() => setMessage(""), 3000);
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-4 text-lg font-bold tracking-tight">Business settings</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Business name</label>
          <input name="businessName" value={form.businessName} onChange={handleChange} className={inputClass} placeholder="e.g. Arsal General Store" />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Shown on PDFs and reminder messages.</p>
        </div>
        <div>
          <label className={labelClass}>Business phone (optional)</label>
          <input name="businessPhone" type="tel" value={form.businessPhone} onChange={handleChange} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="paymentDetails">Where customers can pay you (optional)</label>
          <input id="paymentDetails" name="paymentDetails" value={form.paymentDetails} onChange={handleChange} className={inputClass} placeholder="e.g. Easypaisa 0300-1234567 (Arsal)" />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Added to reminders and WhatsApp receipts.</p>
        </div>
        <div>
          <label className={labelClass}>Reminder message</label>
          <textarea name="reminderTemplate" rows={7} value={form.reminderTemplate} onChange={handleChange} className={inputClass} />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Use <code>{"{customer_name}"}</code>, <code>{"{amount}"}</code> and <code>{"{business_name}"}</code>. You can still edit each message before sending.
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 text-xs whitespace-pre-line text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p className="mb-1 font-semibold">Preview</p>
          {fillTemplate(form.reminderTemplate || DEFAULT_TEMPLATE, { name: "Ahmed", amount: 5000, businessName: form.businessName, paymentDetails: form.paymentDetails.trim() })}
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className={primaryButton}>Save</button>
          <button type="button" onClick={() => setForm({ ...form, reminderTemplate: DEFAULT_TEMPLATE })} className={secondaryButton}>Reset message</button>
          {message && <span className="text-sm text-emerald-600 dark:text-emerald-400">{message}</span>}
        </div>
      </form>
    </section>
  );
}

export default SettingsPage;
