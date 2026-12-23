import { useState } from "react";
import { updateCustomer, logReminder } from "../data/khata";
import { fillTemplate } from "../data/settings";
import { smsLink, toWhatsAppNumber, whatsAppLink } from "../utils/khata";
import { formatDate, formatMoney, today } from "../utils/helpers";
import { showDone } from "../utils/notice";
import { inputClass, labelClass, pillClass, primaryButton } from "../constants/styles";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { t } from "../i18n";

// 📅 When this customer will pay
export function DueDateSheet({ uid, customer, onClose }) {
  const [dueDate, setDueDate] = useState(customer.dueDate || "");

  function saveDue(value) {
    updateCustomer(uid, customer.docId, { dueDate: value });
    onClose();
    showDone(value ? t("Payment date saved") : t("Payment date removed"));
  }

  return (
    <BottomSheet title={t("When will {0} pay?", customer.name)} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (dueDate) saveDue(dueDate); }} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {[[7, t("In 1 week")], [15, t("In 15 days")], [30, t("In 1 month")]].map(([days, label]) => (
            <button key={days} type="button" aria-pressed={dueDate === inDays(days)} onClick={() => setDueDate(inDays(days))} className={pillClass(dueDate === inDays(days))}>{label}</button>
          ))}
        </div>
        <label className={labelClass}>
          {t("Or choose a date")}
          <input type="date" value={dueDate} min={today()} onChange={(e) => setDueDate(e.target.value)} className={inputClass + " mt-1 min-h-12"} />
        </label>
        <button type="submit" disabled={!dueDate} className={primaryButton + " min-h-12 w-full disabled:opacity-50"}>{t("Save")}</button>
        {customer.dueDate && <button type="button" onClick={() => saveDue("")} className="min-h-11 w-full text-sm font-semibold text-rose-600 dark:text-rose-400">{t("Remove the date")}</button>}
      </form>
    </BottomSheet>
  );
}

// "YYYY-MM-DD" so many days from today
function inDays(days) {
  const d = new Date(today() + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const sendButton = "min-h-12 content-center rounded-xl px-3 text-center text-sm font-semibold text-white ";

// 🔔 The reminder message, ready to send, and the ones sent before.
// Nothing is ever sent automatically: the user taps Send and their own app opens.
function ReminderPanel({ uid, customer, balance, settings, history, onClose }) {
  const [text, setText] = useState(() =>
    fillTemplate(settings.reminderTemplate, { name: customer.name, amount: balance, businessName: settings.businessName, paymentDetails: settings.paymentDetails }),
  );
  const number = toWhatsAppNumber(customer.phone);

  function sent(channel) {
    logReminder(uid, { customerId: customer.docId, channel, amount: balance });
  }

  return (
    <BottomSheet title={t("Remind {0}", customer.name)} onClose={onClose}>
      {balance <= 0 ? (
        <p className="text-slate-600 dark:text-slate-300">{t("Nothing is pending, so there is nothing to remind.")}</p>
      ) : (
        <>
          <label className={labelClass}>
            {t("Message (you can change it)")}
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className={inputClass + " mt-1"} />
          </label>
          {customer.phone ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {number ? (
                <a href={whatsAppLink(customer.phone, text)} onClick={() => sent("whatsapp")} target="_blank" rel="noreferrer" className={sendButton + "bg-emerald-600 hover:bg-emerald-700"}><Icon name="whatsapp" /> WhatsApp</a>
              ) : <p className="text-sm text-slate-500 dark:text-slate-400">{t("This number is not for WhatsApp.")}</p>}
              <a href={smsLink(customer.phone, text)} onClick={() => sent("sms")} className={sendButton + "bg-sky-600 hover:bg-sky-700"}><Icon name="chat" /> SMS</a>
            </div>
          ) : (
            <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-100">{t("No mobile number yet. Add it from More, then Edit person.")}</p>
          )}
          <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">{t("Your own app opens with this message. You press Send there.")}</p>
        </>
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
    </BottomSheet>
  );
}

export default ReminderPanel;
