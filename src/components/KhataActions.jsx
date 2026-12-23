import { logReminder } from "../data/khata";
import { fillTemplate } from "../data/settings";
import { smsLink, whatsAppLink } from "../utils/khata";
import { toWhatsAppNumber } from "../utils/phone";
import { formatDayMonth, today } from "../utils/helpers";
import { showNotice } from "../utils/notice";
import { cardClass, iconButton, inputClass, pillClass } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

const cell = "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[13px] font-semibold transition hover:bg-slate-100 dark:hover:bg-slate-800";

// 📅 Set date · SMS · WhatsApp. The two message buttons open the user's own app with the reminder already written
export function QuickActions({ uid, customer, balance, settings, onDate }) {
  const due = balance > 0 && customer.dueDate;
  const text = fillTemplate(settings.reminderTemplate, { name: customer.name, amount: balance, businessName: settings.businessName, paymentDetails: settings.paymentDetails });

  function message(channel, icon, label, color, href, hasNumber) {
    const why = balance <= 0 ? t("Nothing is pending, so there is nothing to remind.") : !hasNumber ? t("Add a mobile number (Edit) to send reminders.") : "";
    const inside = <><Icon name={icon} className={"text-2xl " + color} /> {label}</>;
    if (why) return <button onClick={() => showNotice({ text: why, seconds: 5 })} className={cell + " opacity-50"}>{inside}</button>;
    return (
      <a href={href} target={channel === "whatsapp" ? "_blank" : undefined} rel="noreferrer" onClick={() => logReminder(uid, { customerId: customer.docId, channel, amount: balance })} className={cell}>
        {inside}
      </a>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 p-1 dark:border-slate-800">
      <button onClick={onDate} className={cell + (due && due < today() ? " text-rose-600 dark:text-rose-400" : "")}>
        <Icon name="calendar" className="text-2xl" /> {due ? t("Due {0}", formatDayMonth(due)) : t("Set date")}
      </button>
      {message("sms", "chat", "SMS", "text-sky-600 dark:text-sky-400", smsLink(customer.phone || "", text), Boolean(customer.phone))}
      {message("whatsapp", "whatsapp", "WhatsApp", "text-emerald-600 dark:text-emerald-400", whatsAppLink(customer.phone || "", text), Boolean(toWhatsAppNumber(customer.phone || "")))}
    </div>
  );
}

const toolClass = (on) =>
  "grid h-12 w-11 shrink-0 sm:w-12 place-items-center rounded-2xl border text-xl transition disabled:opacity-40 " +
  (on
    ? "border-indigo-600 bg-indigo-100 text-indigo-700 dark:border-indigo-300 dark:bg-slate-800 dark:text-indigo-200"
    : "border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800");

// 🔎 Search · sort · PDF · Live Khata. status = "On" / "Invited" / "" (not started)
export function LedgerTools({ tool, setTool, sorted, onPdf, exporting, empty, liveOpen, onLive, status }) {
  const toggle = (name) => setTool(tool === name ? null : name);
  return (
    <div className="flex gap-1.5 sm:gap-2">
      <button onClick={() => toggle("search")} disabled={empty} aria-expanded={tool === "search"} aria-label={t("Search entries")} title={t("Search entries")} className={toolClass(tool === "search")}><Icon name="search" /></button>
      <button onClick={() => toggle("sort")} disabled={empty} aria-expanded={tool === "sort"} aria-label={t("Sort entries")} title={t("Sort entries")} className={toolClass(tool === "sort" || sorted)}><Icon name="sort" /></button>
      <button onClick={onPdf} disabled={exporting} aria-label={exporting ? t("Preparing...") : t("Ledger PDF")} title={t("Ledger PDF")} className={toolClass(false)}><Icon name="pdf" /></button>
      <button onClick={onLive} aria-expanded={liveOpen} className={toolClass(liveOpen) + " !flex !w-auto min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 !text-[15px] font-semibold"}>
        <Icon name="user" className="max-sm:hidden" />
        <span className="truncate">{t("Live Khata")}</span>
        <LiveBadge>{status || t("New")}</LiveBadge>
        <Icon name="chevron" className={"text-sm transition " + (liveOpen ? "rotate-180" : "")} />
      </button>
    </div>
  );
}

export const LiveBadge = ({ children }) => (
  <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-indigo-900">{children}</span>
);

// 🤝 What "Live Khata" offers: options = [{ icon, title, text, onClick }]
export function LiveMenu({ options, onClose }) {
  return (
    <section className={cardClass}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-lg font-bold">{t("Live Khata")}</h3>
        <button onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2.5 text-lg text-slate-500 dark:text-slate-400"}><Icon name="close" /></button>
      </div>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {options.map((o) => (
          <li key={o.title}>
            <button onClick={o.onClick} className="flex w-full items-center gap-3 rounded-xl py-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800">
              <Icon name={o.icon} className="text-2xl text-indigo-600 dark:text-indigo-300" />
              <span className="min-w-0">
                <span className="block font-semibold">{o.title}</span>
                <span className="block text-sm text-slate-500 dark:text-slate-400">{o.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The search box or the sort choices, right above the entries
export function LedgerFilter({ tool, search, setSearch, sort, setSort, sorts }) {
  if (tool === "search") {
    return <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass + " mt-3"} placeholder={t("Search description, amount or date")} aria-label={t("Search description, amount or date")} autoFocus />;
  }
  if (tool === "sort") {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries(sorts).map(([id, label]) => (
          <button key={id} onClick={() => setSort(id)} aria-pressed={sort === id} className={pillClass(sort === id) + " min-h-11"}>{t(label)}</button>
        ))}
      </div>
    );
  }
  return null;
}
