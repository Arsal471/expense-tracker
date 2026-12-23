import { Link } from "react-router-dom";
import Icon from "./Icon";
import { SelectBox } from "./SelectBar";
import { getCategory, isBuiltInCategory, isLoan, TYPE_STYLES } from "../constants/categories";
import { formatDate, formatMoney } from "../utils/helpers";
import { t, tAuto } from "../i18n";

const action = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ";
const plain = action + "bg-slate-100 dark:bg-slate-800";

// 🧾 One personal entry. A tap opens it: the whole text, Edit and Delete
function MoneyRow({ entry: e, open, onToggle, selection, onEdit, onDelete }) {
  const look = getCategory(e.category, e.type);
  const style = TYPE_STYLES[e.type];
  const category = isBuiltInCategory(e.category, e.type) ? t(e.category) : e.category;
  const title = e.title === e.category ? category : tAuto(e.title);
  const details = [formatDate(e.date), style.tag && t(style.tag), title !== category && category].filter(Boolean).join(" · ");
  const shown = open && !selection.on;

  return (
    <li className="relative rounded-xl">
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
          {isLoan(e.type) && <Link to={e.type === "borrow" || e.type === "repay" ? "/loans?side=borrowed" : "/loans"} className={plain}><Icon name="swap" /> {t("Open loans")}</Link>}
          <button onClick={onDelete} className={action + "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"}><Icon name="trash" /> {t("Delete")}</button>
        </div>
      )}
    </li>
  );
}

export default MoneyRow;
