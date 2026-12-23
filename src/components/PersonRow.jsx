import { Link } from "react-router-dom";
import { kindOf } from "../utils/khata";
import { formatDayMonth, formatMoney, today } from "../utils/helpers";
import { t } from "../i18n";

const muted = "text-slate-500 dark:text-slate-400";
const daysLate = (date) => Math.round((new Date(today()) - new Date(date)) / 86400000);

// 👤 One person of the khata: who owes whom, how much, and when it is due
function PersonRow({ party: c }) {
  const get = c.balance > 0;
  const color = get ? "text-emerald-600 dark:text-emerald-400" : c.balance < 0 ? "text-rose-600 dark:text-rose-400" : muted;
  return (
    <Link to={"/khata/" + c.docId} className="flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-100 dark:hover:bg-slate-800">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">{c.name[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{c.name}</span>
        <Note party={c} />
      </span>
      <span className={"text-end " + color}>
        <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{formatMoney(Math.abs(c.balance))}</span>
        <span className="block text-[13px] font-semibold">{get ? t("owes you") : c.balance < 0 ? t("you owe") : t("settled")}</span>
      </span>
    </Link>
  );
}

function Note({ party: c }) {
  const supplier = kindOf(c) === "supplier";
  const late = !supplier && c.balance > 0 && c.dueDate ? daysLate(c.dueDate) : null;
  if (late > 0) return <span className="block truncate text-[13px] font-semibold text-rose-600 dark:text-rose-400">{late === 1 ? t("1 day late") : t("{0} days late", late)}</span>;
  const text = supplier
    ? t("Supplier")
    : late !== null
      ? late === 0 ? t("Due today") : t("Pays by {0}", formatDayMonth(c.dueDate))
      : c.lastDate ? t("last {0}", formatDayMonth(c.lastDate)) : t("No entry yet");
  return <span className={"block truncate text-[13px] " + muted}>{text}</span>;
}

export default PersonRow;
