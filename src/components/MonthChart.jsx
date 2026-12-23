import { useMemo } from "react";
import CategoryPie from "./CategoryPie";
import StepPicker from "./StepPicker";
import { categorySlices, getMoves } from "../utils/dashboard";
import { formatMonth } from "../utils/helpers";
import { cardClass } from "../constants/styles";
import { t } from "../i18n";

// 🥧 One month's personal expenses by category. onPick(category) = a tap on a category in the list
function MonthChart({ expenses, month, onMonthChange, onPick }) {
  const slices = useMemo(() => {
    const moves = getMoves({ entries: expenses, business: [], khata: [], parties: [] });
    return categorySlices(moves, moves.filter((m) => m.date.startsWith(month)));
  }, [expenses, month]);

  return (
    <section className="space-y-3">
      <StepPicker unit="month" value={month} onChange={onMonthChange} />
      {slices.length === 0 ? (
        <p className={cardClass + " text-center text-slate-600 dark:text-slate-300"}>{t("No expenses in {0}.", formatMonth(month))}</p>
      ) : (
        <div className={cardClass}>
          <CategoryPie key={month} slices={slices} onPick={onPick} />
          <p className="mt-3 text-center text-[13px] text-slate-500 dark:text-slate-400">{t("Tap a category to see its entries.")}</p>
        </div>
      )}
    </section>
  );
}

export default MonthChart;
