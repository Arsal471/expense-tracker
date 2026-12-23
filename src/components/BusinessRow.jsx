import Icon from "./Icon";
import { formatMoney } from "../utils/helpers";
import { getTint, oweTint } from "../constants/styles";
import { t } from "../i18n";

const rowAction = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ";

// 🧾 One line of the cashbook or the shop costs. A tap opens it and shows children (the buttons).
//   dir "in" (green, +) | "out" (red, −).  removed = still in the list with a line through it, but not counted
function BusinessRow({ id, dir, icon, title, details, amount, removed, open, onToggle, children }) {
  const isIn = dir === "in";
  return (
    <li id={"item-" + id} className="rounded-xl">
      <button onClick={onToggle} aria-expanded={open} className={"flex w-full items-center gap-3 px-2 py-2 text-start " + (removed ? "opacity-60" : "")}>
        <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg " + (isIn ? getTint : oweTint)}><Icon name={icon} /></span>
        <span className="min-w-0 flex-1">
          <span className={"block font-semibold " + (open ? "break-words " : "truncate ") + (removed ? "line-through" : "")}>{title}</span>
          <span className={"block text-[13px] text-slate-500 dark:text-slate-400 " + (open ? "break-words" : "truncate")}>{[...details, removed && t("removed")].filter(Boolean).join(" · ")}</span>
        </span>
        <span dir="ltr" className={"shrink-0 font-bold whitespace-nowrap tabular-nums " + (isIn ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>{isIn ? "+" : "−"}{formatMoney(amount)}</span>
      </button>
      {open && <div className="flex flex-wrap gap-2 px-2 pb-3">{children}</div>}
    </li>
  );
}

// Remove, or for a removed entry: count it again
export function RemoveButton({ removed, onRemove, onRestore }) {
  return removed ? (
    <button onClick={onRestore} className={rowAction + "bg-slate-100 dark:bg-slate-800"}><Icon name="undo" /> {t("Count it again")}</button>
  ) : (
    <button onClick={onRemove} className={rowAction + "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"}><Icon name="trash" /> {t("Remove")}</button>
  );
}

export default BusinessRow;
