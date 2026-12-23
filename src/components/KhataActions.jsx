import { showNotice } from "../utils/notice";
import { cardClass, iconButton, inputClass, pillClass } from "../constants/styles";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { t } from "../i18n";

const cell = "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-1 whitespace-nowrap text-center text-[13px] font-semibold transition hover:bg-slate-100 dark:hover:bg-slate-800";
const iconColor = "text-lg text-indigo-600 dark:text-indigo-300";

// 🔔 Remind · Set date · PDF. A supplier only has the PDF: there is nobody to remind
export function QuickActions({ customer, balance, isCustomer, onRemind, onDate, onPdf, exporting }) {
  const due = balance > 0 && customer.dueDate;
  const why = balance <= 0 ? t("Nothing is pending, so there is nothing to remind.") : "";
  return (
    <div className={cardClass + " grid gap-1 px-1 py-1 " + (isCustomer ? "grid-cols-[1fr_auto_1fr]" : "")}>
      {isCustomer && (
        <>
          <button onClick={why ? () => showNotice({ text: why, seconds: 5 }) : onRemind} className={cell + (why ? " opacity-60" : "")}><Icon name="whatsapp" className={iconColor} /> {t("Remind")}</button>
          <button onClick={onDate} className={cell}><Icon name="calendar" className={iconColor} /> {due ? t("Change date") : t("Set date")}</button>
        </>
      )}
      <button onClick={onPdf} disabled={exporting} className={cell}><Icon name="pdf" className={iconColor} /> {exporting ? t("Preparing...") : "PDF"}</button>
    </div>
  );
}

// ☰ Everything else for this person: options = [{ icon, title, text, onClick }]
export function MoreMenu({ options, onClose }) {
  return (
    <BottomSheet title={t("More")} onClose={onClose}>
      <OptionList options={options} />
    </BottomSheet>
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
      <OptionList options={options} />
    </section>
  );
}

export function OptionList({ options }) {
  return (
    <ul className="divide-y divide-slate-200 dark:divide-slate-800">
      {options.map((o) => (
        <li key={o.title}>
          <button onClick={o.onClick} className={"flex min-h-12 w-full items-center gap-3 rounded-xl py-2 text-start hover:bg-slate-100 dark:hover:bg-slate-800 " + (o.danger ? "text-rose-600 dark:text-rose-400" : "")}>
            <Icon name={o.icon} className={"text-2xl " + (o.danger ? "" : "text-indigo-600 dark:text-indigo-300")} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.title}</span>
              {o.text && <span className="block text-sm text-slate-500 dark:text-slate-400">{o.text}</span>}
            </span>
            {o.badge && <LiveBadge>{o.badge}</LiveBadge>}
          </button>
        </li>
      ))}
    </ul>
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
