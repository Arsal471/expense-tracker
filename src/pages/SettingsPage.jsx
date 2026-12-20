import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useSettings, saveSettings, DEFAULT_TEMPLATE, fillTemplate } from "../data/settings";
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";

// ⚙️ Business name, phone and the reminder message
function SettingsPage() {
  const { user } = useAuth();
  const settings = useSettings(user);
  if (settings.loading) return <p className="py-20 text-center text-slate-500">⏳ Loading...</p>;
  // key: start the form again once saved values arrive from the cloud
  return <SettingsForm key={JSON.stringify(settings.saved)} uid={user.uid} settings={settings} />;
}

function SettingsForm({ uid, settings }) {
  const [form, setForm] = useState({
    businessName: settings.businessName,
    businessPhone: settings.businessPhone,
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
      reminderTemplate: form.reminderTemplate.trim() || DEFAULT_TEMPLATE,
    }).catch((err) => console.error(err));
    setMessage("✅ Saved");
    setTimeout(() => setMessage(""), 3000);
  }

  return (
    <section className={cardClass + " mx-auto max-w-xl"}>
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">⚙️ Business Settings</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Business name</label>
          <input name="businessName" value={form.businessName} onChange={handleChange} className={inputClass} placeholder="e.g. Arsal General Store" />
          <p className="mt-1 text-xs text-slate-500">Shown on PDFs and reminder messages.</p>
        </div>
        <div>
          <label className={labelClass}>Business phone (optional)</label>
          <input name="businessPhone" type="tel" value={form.businessPhone} onChange={handleChange} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Reminder message</label>
          <textarea name="reminderTemplate" rows={7} value={form.reminderTemplate} onChange={handleChange} className={inputClass} />
          <p className="mt-1 text-xs text-slate-500">
            Use <code>{"{customer_name}"}</code>, <code>{"{amount}"}</code> and <code>{"{business_name}"}</code>. You can still edit each message before sending.
          </p>
        </div>
        <div className="rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-line text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p className="mb-1 font-semibold">Preview</p>
          {fillTemplate(form.reminderTemplate || DEFAULT_TEMPLATE, { name: "Ahmed", amount: 5000, businessName: form.businessName })}
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className={primaryButton}>Save</button>
          <button type="button" onClick={() => setForm({ ...form, reminderTemplate: DEFAULT_TEMPLATE })} className={secondaryButton}>Reset message</button>
          {message && <span className="text-sm text-emerald-600">{message}</span>}
        </div>
      </form>
    </section>
  );
}

export default SettingsPage;
