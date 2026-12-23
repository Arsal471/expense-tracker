import { Link } from "react-router-dom";
import { LiveBadge } from "./KhataActions";
import { hasDue, kindOf } from "../utils/khata";
import { formatDayMonth, formatMoney, today } from "../utils/helpers";
import { t } from "../i18n";

const muted = "text-slate-500 dark:text-slate-400";
const red = "font-semibold text-rose-600 dark:text-rose-400";
const daysLate = (date) => Math.round((new Date(today()) - new Date(date)) / 86400000);

// 👤 One person of the khata: who owes whom, how much, and when it is due
//   query     added to the link, e.g. "?entry=gave" opens that form
//   live      "live" | "open" when the khata is shared or they are invited
//   waiting   how many of their entries wait for my answer
//   disputed  they said through their link that the khata is wrong
function PersonRow({ party: c, query = "", live, waiting, disputed }) {
  const get = c.balance > 0;
  const color = get ? "text-emerald-600 dark:text-emerald-400" : c.balance < 0 ? "text-rose-600 dark:text-rose-400" : muted;
  const [note, noteColor] = getNote(c, waiting, disputed);
  return (
    <Link to={"/khata/" + c.docId + query} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-slate-100 dark:hover:bg-slate-800">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">{c.name[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">
          <span className="truncate">{c.name}</span>
          {live && <LiveBadge>{live === "live" ? t("Live") : t("Invited")}</LiveBadge>}
        </span>
        <span className={"block truncate text-[13px] " + noteColor}>{note}</span>
      </span>
      <span className={"text-end " + color}>
        <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{formatMoney(Math.abs(c.balance))}</span>
        <span className="block text-[13px] font-semibold">{get ? t("owes you") : c.balance < 0 ? t("you owe") : t("settled")}</span>
      </span>
    </Link>
  );
}

// The most important thing about this person: [text, colour]
function getNote(c, waiting, disputed) {
  if (waiting) return [waiting === 1 ? t("1 entry waits for you") : t("{0} entries wait for you", waiting), "font-semibold text-amber-700 dark:text-amber-300"];
  if (disputed) return [t("Says the khata is wrong"), red];
  if (hasDue(c)) {
    const late = daysLate(c.dueDate);
    if (late > 0) return [late === 1 ? t("1 day late") : t("{0} days late", late), red];
    return [late === 0 ? t("Due today") : t("Pays by {0}", formatDayMonth(c.dueDate)), muted];
  }
  if (kindOf(c) === "supplier") return [t("Supplier"), muted];
  return [c.lastDate ? t("Last entry {0}", formatDayMonth(c.lastDate)) : t("No entry yet"), muted];
}

export default PersonRow;
