import { Link } from "react-router-dom";
import Icon from "./Icon";
import { SelectBox } from "./SelectBar";
import { getCategory, isBuiltInCategory, isLoan, TYPE_STYLES } from "../constants/categories";
import { formatDate, formatMoney } from "../utils/helpers";
import { t, tAuto } from "../i18n";

const action = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ";
const tileClass = "rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const plain = action + "bg-slate-100 dark:bg-slate-800";

// 🧾 One personal entry. A tap opens it: the whole text, Edit and Delete.
// tile = a small box for the grid. An open tile gets the whole width and looks like a row
function MoneyRow({ entry: e, open, onToggle, selection, tile = false, onEdit, onDelete }) {
  const look = getCategory(e.category, e.type);
  const style = TYPE_STYLES[e.type];
  const category = isBuiltInCategory(e.category, e.type) ? t(e.category) : e.category;
  const title = e.title === e.category ? category : tAuto(e.title);
  const details = [formatDate(e.date), style.tag && t(style.tag), title !== category && category].filter(Boolean).join(" · ");
  const shown = open && !selection.on;

  if (tile && !shown) {
    return (
      <li className={tileClass + " relative flex"}>
        <button onClick={onToggle} aria-expanded="false" className="min-w-0 flex-1 p-3 text-start">
          <span className="flex items-center justify-between gap-2">
            <span aria-hidden="true" className={"grid h-8 w-8 shrink-0 place-items-center rounded-lg " + look.color}>{look.emoji}</span>
            <span dir="ltr" className={"min-w-0 text-sm font-bold break-words tabular-nums " + style.text}>{style.sign}{formatMoney(e.amount)}</span>
          </span>
          <span className="mt-1.5 block truncate text-sm font-semibold">{title}</span>
          <span className="block truncate text-[13px] text-slate-500 dark:text-slate-400">{details}</span>
        </button>
        {selection.on && <span className="grid place-items-center pe-3"><SelectBox selection={selection} id={e.id} label={title + " " + formatMoney(e.amount)} /></span>}
      </li>
    );
  }

  return (
    <li className={"relative " + (tile ? tileClass + " col-span-full px-1.5" : "")}>
      <div className="flex items-center gap-3 px-2">
        <SelectBox selection={selection} id={e.id} label={title + " " + formatMoney(e.amount)} />
        <button onClick={onToggle} aria-expanded={shown} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-start">
          <span aria-hidden="true" className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg " + look.color}>{look.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className={"block font-semibold " + (shown ? "break-words" : "truncate")}>{title}</span>
            <span className={"block text-[13px] text-slate-500 dark:text-slate-400 " + (shown ? "break-words" : "truncate")}>{details}</span>
          </span>
          <span dir="ltr" className={"shrink-0 font-bold whitespace-nowrap tabular-nums " + style.text}>{style.sign}{formatMoney(e.amount)}</span>
        </button>
      </div>
      {shown && (
        <div className="flex flex-wrap gap-2 px-2 pb-3">
          <button onClick={onEdit} className={plain}><Icon name="edit" /> {t("Edit")}</button>
          {isLoan(e.type) && <Link to={e.type === "borrow" || e.type === "repay" ? "/personal?view=loans&side=borrowed" : "/personal?view=loans"} className={plain}><Icon name="swap" /> {t("Open loans")}</Link>}
          <button onClick={onDelete} className={action + "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"}><Icon name="trash" /> {t("Delete")}</button>
        </div>
      )}
    </li>
  );
}

export default MoneyRow;
