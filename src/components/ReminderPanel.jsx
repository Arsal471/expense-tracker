import { useState } from "react";
import { updateCustomer, logReminder } from "../data/khata";
import { fillTemplate } from "../data/settings";
import { toWhatsAppNumber, whatsAppLink } from "../utils/khata";
import { formatDate, formatMoney, today } from "../utils/helpers";
import { cardClass, inputClass, labelClass, secondaryButton } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

// 🔔 Due date + editable reminder message (WhatsApp / SMS) + history.
// Nothing is ever sent automatically: the user taps Send and their own app opens.
function ReminderPanel({ uid, customer, balance, settings, history, onClose }) {
  const [dueDate, setDueDate] = useState(customer.dueDate || "");
  const [text, setText] = useState(() =>
    fillTemplate(settings.reminderTemplate, { name: customer.name, amount: balance, businessName: settings.businessName, paymentDetails: settings.paymentDetails }),
  );
  const [saved, setSaved] = useState(false);
  const number = toWhatsAppNumber(customer.phone);

  function saveDue(value) {
    setDueDate(value);
    updateCustomer(uid, customer.docId, { dueDate: value });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function sent(channel) {
    logReminder(uid, { customerId: customer.docId, channel, amount: balance });
  }

  const waLink = whatsAppLink(customer.phone, text);
  // "?&body=" works on both Android and iPhone
  const smsLink = `sms:${customer.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`;

  return (
    <section className={cardClass}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">{t("Payment reminder")}</h3>
        <button onClick={onClose} aria-label={t("Close")} className="grid h-11 w-11 place-items-center text-lg text-slate-500 dark:text-slate-400"><Icon name="close" /></button>
      </div>

      <div className="mb-3 flex items-end gap-2">
        <div className="flex-1">
          <label className={labelClass}>{t("Payment due date")}</label>
          <input type="date" value={dueDate} min={today()} onChange={(e) => saveDue(e.target.value)} className={inputClass} />
        </div>
        {dueDate && (
          <button onClick={() => saveDue("")} className={secondaryButton + " text-xs"}>{t("Clear")}</button>
        )}
      </div>
      {saved && <p className="-mt-2 mb-2 text-xs text-emerald-600 dark:text-emerald-400">{t("Due date saved")}</p>}

      {balance > 0 ? (
        <>
          <label className={labelClass}>{t("Message (edit before sending)")}</label>
          <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <a
              href={number ? waLink : undefined}
              onClick={() => number && sent("whatsapp")}
              target="_blank"
              rel="noreferrer"
              className={"rounded-xl px-3 py-2 text-center text-sm font-semibold text-white " + (number ? "bg-emerald-600 hover:bg-emerald-700" : "pointer-events-none bg-slate-300")}
            >
              <Icon name="chat" /> WhatsApp
            </a>
            <a
              href={customer.phone ? smsLink : undefined}
              onClick={() => customer.phone && sent("sms")}
              className={"rounded-xl px-3 py-2 text-center text-sm font-semibold text-white " + (customer.phone ? "bg-slate-600 hover:bg-slate-700" : "pointer-events-none bg-slate-300")}
            >
              <Icon name="mail" /> SMS
            </a>
          </div>
          {!customer.phone && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t("Add a mobile number (Edit) to send reminders.")}</p>}
        </>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">{t("Nothing is pending, so there is nothing to remind.")}</p>
      )}

      {history.length > 0 && (
        <div className="mt-4">
          <p className={labelClass}>{t("Reminder history")}</p>
          <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
            {history.slice(0, 5).map((r) => (
              <li key={r.docId}>
                {r.channel === "sms" ? "SMS" : "WhatsApp"} · {formatDate(new Date(r.createdAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10))} · {formatMoney(r.amount)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default ReminderPanel;
