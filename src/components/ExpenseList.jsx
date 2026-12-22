import { memo, useState, useCallback, useRef, useLayoutEffect } from "react";
import EditExpenseModal from "./EditExpenseModal";
import { getCategory, isLoan, TYPE_STYLES } from "../constants/categories";
import { formatDate, formatMoney } from "../utils/helpers";
import Icon from "./Icon";
import { SelectBar, SelectBox } from "./SelectBar";
import { useSelection } from "../hooks/useSelection";
import { t, tAuto } from "../i18n";

// allEntries = every entry (not just the filtered ones) — the edit form needs it for balance checks
function ExpenseList({ expenses, allEntries, hasAnyExpense, onDelete, onDeleteMany, onEdit }) {
  // Which expense is being edited? null = none (modal closed)
  const [editing, setEditing] = useState(null);

  const selection = useSelection(expenses.map((e) => e.id));
  const selecting = selection.on;

  const closeModal = useCallback(() => setEditing(null), []);

  // 📱 Phone: show 4 rows, then scroll inside the card.
  // Rows have different heights on a phone (long dates wrap), so we measure where the 4th row ends.
  const listRef = useRef(null);
  const [maxHeight, setMaxHeight] = useState(null); // null = no limit (full list)

  useLayoutEffect(() => {
    function measure() {
      const list = listRef.current;
      const isPhone = window.matchMedia("(max-width: 639px)").matches; // below Tailwind's "sm"
      if (!list || !isPhone || list.children.length <= 4) {
        setMaxHeight(null);
        return;
      }
      const fourth = list.children[3];
      setMaxHeight(fourth.offsetTop + fourth.offsetHeight); // bottom of the 4th row
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure); // 🧹 cleanup
  }, [expenses, selecting]);

  if (expenses.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-slate-200 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        {hasAnyExpense
          ? t("No entries match these filters")
          : t("Nothing here yet — add your first entry!")}
      </div>
    );
  }

  return (
    <>
      <SelectBar selection={selection} onDelete={async () => (await onDeleteMany(selection.picked)) && selection.stop()} />
      <ul
        ref={listRef}
        style={maxHeight ? { maxHeight } : undefined}
        className={"relative space-y-2 " + (maxHeight ? "overflow-y-auto overscroll-contain" : "")}
      >
        {expenses.map((expense) => {
          const cat = getCategory(expense.category, expense.type);
          const style = TYPE_STYLES[expense.type];
          return (
            <li
              key={expense.id}
              className="group relative flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-indigo-200 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-500/40  dark:hover:bg-slate-800"
            >
              <SelectBox selection={selection} id={expense.id} label={tAuto(expense.title)} />
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-xl shadow-sm dark:bg-slate-800">
                {cat.emoji}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{tAuto(expense.title)}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className={"rounded-full px-2 py-0.5 font-medium " + cat.color}>
                    {isLoan(expense.type) ? cat.name : t(cat.name)}
                  </span>
                  {style.tag && <span className="font-medium">{t(style.tag)}</span>}
                  <span>{formatDate(expense.date)}</span>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                {/* income = green "+", expense = red "−", savings = blue. Phone: buttons sit under the amount so the title has room */}
                <p dir="ltr" className={"font-semibold tabular-nums " + style.text}>
                  {style.sign}
                  {formatMoney(expense.amount)}
                </p>

                {!selecting && <div className="flex gap-1 sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <button
                    onClick={() => setEditing(expense)}
                    className="rounded-xl p-1.5 hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                    aria-label={t("Edit")}
                    title={t("Edit")}
                  >
                    <Icon name="edit" />
                  </button>
                  <button
                    onClick={() => onDelete(expense.id)}
                    className="rounded-xl p-1.5 hover:bg-rose-100 dark:hover:bg-rose-500/20"
                    aria-label={t("Delete")}
                    title={t("Delete")}
                  >
                    <Icon name="trash" />
                  </button>
                </div>}
              </div>
            </li>
          );
        })}
      </ul>

      {/* render the modal only while an expense is being edited */}
      {editing && (
        <EditExpenseModal
          expense={editing}
          entries={allEntries}
          onClose={closeModal}
          onSave={(data) => {
            onEdit(editing.id, data);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export default memo(ExpenseList);
