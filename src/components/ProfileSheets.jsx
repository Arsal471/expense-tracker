import { useRef, useState } from "react";
import { FieldError } from "./AmountPad";
import BottomSheet from "./BottomSheet";
import { OptionList } from "./KhataActions";
import PinInput from "./PinInput";
import { useAuth } from "../context/AuthContext";
import { DEFAULT_TEMPLATE, fillTemplate, isDefaultTemplate, removePhoto, savePhoto, saveSettings } from "../data/settings";
import { getAuthError } from "../utils/authErrors";
import { compressPhoto } from "../utils/image";
import { formatPhone, isPhone } from "../utils/khata";
import { showDone } from "../utils/notice";
import { NOTIFY_TYPES, notifyPrefs } from "../utils/notifications";
import { checkPin, hasPin, removePin, setPin } from "../utils/pin";
import { stopPush } from "../utils/push";
import { inputClass, labelClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

// 🗂️ The forms that open from the Profile page. Each one changes one thing, then closes and says that it is saved.

const PHONE_ERROR = t("Check the mobile number, e.g. 0300-1234567 or +92 300 1234567");
const hint = "mt-1 text-[13px] text-slate-500 dark:text-slate-400";

function Field({ label, note, error, ...input }) {
  return (
    <div>
      <label className={labelClass}>
        {label}
        <input {...input} className={inputClass + " mt-1 min-h-11"} />
      </label>
      {error ? <FieldError text={error} /> : note && <p className={hint}>{note}</p>}
    </div>
  );
}

function SaveButton({ busy, children = t("Save") }) {
  return <button type="submit" disabled={busy} className={primaryButton + " min-h-11 w-full text-base! disabled:opacity-50"}>{busy ? t("Please wait...") : children}</button>;
}

export function PhotoSheet({ uid, photo, onClose }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const [error, setError] = useState("");

  async function choose(e) {
    const [file] = e.target.files;
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      savePhoto(uid, await compressPhoto(file));
      onClose();
      showDone(t("Photo saved"));
    } catch (err) {
      setError(t(err.message));
    }
  }

  function remove() {
    removePhoto(uid);
    onClose();
    showDone(t("Photo removed"), [{ label: t("Undo"), onClick: () => savePhoto(uid, photo) }]);
  }

  return (
    <BottomSheet title={t("Your photo")} onClose={onClose}>
      <OptionList options={[{ icon: "user", title: t("Take photo"), onClick: () => camera.current.click() }, { icon: "upload", title: t("Choose from gallery"), onClick: () => gallery.current.click() }]} />
      {photo && <OptionList options={[{ icon: "trash", title: t("Remove photo"), danger: true, onClick: remove }]} />}
      <FieldError text={error} />
      <input ref={camera} type="file" accept="image/*" capture="user" onChange={choose} className="hidden" />
      <input ref={gallery} type="file" accept="image/*" onChange={choose} className="hidden" />
    </BottomSheet>
  );
}

export function NameSheet({ user, phone: savedPhone, onClose }) {
  const { updateName } = useAuth();
  const [name, setName] = useState(user.displayName || "");
  const [phone, setPhone] = useState(savedPhone);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({}); // { name, phone }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return setErrors({ name: t("Name is required") });
    if (phone.trim() && !isPhone(phone)) return setErrors({ phone: PHONE_ERROR });
    setErrors({});
    setBusy(true);
    try {
      if (name.trim() !== user.displayName) await updateName(name.trim());
      if (formatPhone(phone) !== savedPhone) saveSettings(user.uid, { phone: formatPhone(phone) });
      onClose();
      showDone(t("Saved"));
    } catch (err) {
      setErrors({ name: t(getAuthError(err)) });
      setBusy(false);
    }
  }

  return (
    <BottomSheet title={t("Name and mobile number")} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <Field label={t("Name")} name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" error={errors.name} />
        <Field label={t("Mobile number")} name="phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="03xx-xxxxxxx" error={errors.phone} />
        <SaveButton busy={busy} />
      </form>
    </BottomSheet>
  );
}

export function PasswordSheet({ onClose }) {
  const { changePassword } = useAuth();
  const [form, setForm] = useState({ current: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({}); // { current, next, again }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.current) return setErrors({ current: t("Type your current password") });
    if (form.next.length < 6) return setErrors({ next: t("Password must be at least 6 characters") });
    if (form.next !== form.again) return setErrors({ again: t("The two new passwords don't match") });
    setErrors({});
    setBusy(true);
    try {
      await changePassword(form.current, form.next);
      onClose();
      showDone(t("Password changed"));
    } catch (err) {
      const wrong = err.code === "auth/invalid-credential" || err.code === "auth/wrong-password";
      setErrors(wrong ? { current: t("The current password is wrong") } : { again: t(getAuthError(err)) });
      setBusy(false);
    }
  }

  const field = (name, label, autoComplete) => (
    <Field label={label} name={name} type="password" autoComplete={autoComplete} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} error={errors[name]} />
  );
  return (
    <BottomSheet title={t("Change password")} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        {field("current", t("Current password"), "current-password")}
        {field("next", t("New password"), "new-password")}
        {field("again", t("New password again"), "new-password")}
        <SaveButton busy={busy} />
      </form>
    </BottomSheet>
  );
}

export function ShopSheet({ uid, settings, onClose }) {
  const [form, setForm] = useState({ businessName: settings.businessName, businessPhone: settings.businessPhone, paymentDetails: settings.paymentDetails });
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    saveSettings(uid, { businessName: form.businessName.trim(), businessPhone: formatPhone(form.businessPhone), paymentDetails: form.paymentDetails.trim() });
    onClose();
    showDone(t("Saved"));
  }

  return (
    <BottomSheet title={t("Your shop")} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <Field label={t("Business name")} name="businessName" value={form.businessName} onChange={change} placeholder={t("e.g. Arsal General Store")} note={t("Shown on PDFs and reminder messages.")} />
        <Field label={t("Business phone (optional)")} name="businessPhone" type="tel" dir="ltr" value={form.businessPhone} onChange={change} placeholder="03xx-xxxxxxx" />
        <Field label={t("Where customers can pay you (optional)")} name="paymentDetails" value={form.paymentDetails} onChange={change} placeholder={t("e.g. Easypaisa 0300-1234567 (Arsal)")} note={t("Added to reminders and WhatsApp receipts.")} />
        <SaveButton />
      </form>
    </BottomSheet>
  );
}

export function ReminderSheet({ uid, settings, onClose }) {
  const [text, setText] = useState(settings.reminderTemplate);

  function handleSubmit(e) {
    e.preventDefault();
    saveSettings(uid, { reminderTemplate: isDefaultTemplate(text.trim()) ? "" : text.trim() });
    onClose();
    showDone(t("Saved"));
  }

  return (
    <BottomSheet title={t("Reminder message")} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <p className={labelClass}>{t("This is what the customer gets")}</p>
          <p className="rounded-xl bg-slate-100 p-3 text-sm break-words whitespace-pre-line dark:bg-slate-800">
            {fillTemplate(text || DEFAULT_TEMPLATE, { name: t("Ahmed"), amount: 5000, businessName: settings.businessName, paymentDetails: settings.paymentDetails })}
          </p>
        </div>
        <div>
          <label className={labelClass}>
            {t("Change the words")}
            <textarea name="reminderTemplate" rows={7} value={text} onChange={(e) => setText(e.target.value)} className={inputClass + " mt-1"} />
          </label>
          <p className={hint}>{t("Keep these words as they are, the app fills them in:")} <code dir="ltr">{"{customer_name} {amount} {business_name}"}</code></p>
        </div>
        {!isDefaultTemplate(text.trim()) && <button type="button" onClick={() => setText(DEFAULT_TEMPLATE)} className="min-h-11 text-sm font-semibold text-indigo-600 dark:text-indigo-300">{t("Use the app's own message again")}</button>}
        <SaveButton />
      </form>
    </BottomSheet>
  );
}

function Switch({ label, on, onChange }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-7 w-12 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 after:absolute after:start-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:after:start-6 dark:bg-slate-700" />
    </label>
  );
}

// Every switch is saved at once
export function NotificationsSheet({ uid, saved, onClose }) {
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const prefs = notifyPrefs(saved);
  const onPhone = Boolean(saved.notifications) && permission === "granted";
  const save = (data) => saveSettings(uid, data);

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
    <BottomSheet title={t("Notifications")} onClose={onClose}>
      <p className={labelClass}>{t("Tell me about")}</p>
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
    </BottomSheet>
  );
}

// 🔒 PIN lock for this device
export function PinSheet({ uid, onClose }) {
  const [on] = useState(() => hasPin(uid));
  const [pin, setPinText] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (pin.length < 4) return setError(t("Enter 4 digits"));
    if (on) {
      const result = await checkPin(uid, pin);
      if (!result.ok) {
        setPinText("");
        return setError(result.wait ? t("Try again in {0} seconds", result.wait) : t("Wrong PIN"));
      }
      removePin(uid);
    } else {
      if (pin !== again) return setError(t("The two PINs don't match"));
      await setPin(uid, pin);
    }
    onClose();
    showDone(on ? t("PIN removed") : t("PIN is on"));
  }

  const type = (set) => (digits) => { setError(""); set(digits); };
  return (
    <BottomSheet title={on ? t("Turn off PIN") : t("Set a PIN")} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">{t("Ask for a 4-digit PIN when the app opens on this device, or after a minute away. Forgot it? Log in again to remove it.")}</p>
        <PinInput id="pin" label={on ? t("Current PIN") : t("New PIN")} value={pin} onChange={type(setPinText)} data-first />
        {!on && <PinInput id="pin-again" label={t("New PIN again")} value={again} onChange={type(setAgain)} />}
        <FieldError text={error} />
        <SaveButton>{on ? t("Remove PIN") : t("Save PIN")}</SaveButton>
      </form>
    </BottomSheet>
  );
}
