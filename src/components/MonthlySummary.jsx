import { useMemo } from "react";
import { formatMoney, formatMonth } from "../utils/helpers";
import { cardClass } from "../constants/styles";
import { isLoan } from "../constants/categories";
import { t } from "../i18n";

// 📊 Income vs expenses (and savings) per month. A tap on a month shows its entries
function MonthlySummary({ expenses, selectedMonth, onSelectMonth }) {
  const months = useMemo(() => {
    // group with reduce: { "2026-10": { income, expense, saving, withdrawal }, ... }
    const groups = expenses.reduce((acc, e) => {
      if (isLoan(e.type)) return acc; // loans aren't income or expenses — skip them
      const key = e.date.slice(0, 7); // "2026-10-15" → "2026-10"
      if (!acc[key]) acc[key] = { income: 0, expense: 0, saving: 0, withdrawal: 0 };
      acc[key][e.type] += e.amount; // "income", "expense", "saving" or "withdrawal"
      return acc;
    }, {});

    return Object.entries(groups)
      .map(([month, data]) => ({
        month,
        ...data,
        net: data.income - data.expense,
        saved: data.saving - data.withdrawal, // can be negative if you withdrew more
      }))
      .sort((a, b) => b.month.localeCompare(a.month)); // newest month first
  }, [expenses]);

  // biggest number across all months — used to size the bars
  const max = Math.max(...months.map((m) => Math.max(m.income, m.expense)), 1);

  return (
    <section className={cardClass + " px-2 py-2"}>
      {months.length === 0 ? (
        <p className="text-center text-slate-600 dark:text-slate-300">{t("Nothing here yet. Your months show up after the first entry.")}</p>
      ) : (
        <ul className="space-y-1">
          {months.map((m) => {
            const active = m.month === selectedMonth;
            return (
              <li key={m.month}>
                <button
                  onClick={() => onSelectMonth(active ? "" : m.month)}
                  className={
                    "w-full rounded-xl p-2 text-start transition " +
                    (active
                      ? "bg-indigo-50 ring-1 ring-indigo-300 dark:bg-indigo-500/10 dark:ring-indigo-500/40"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800")
                  }
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold">{formatMonth(m.month)}</span>
                    <span
                      dir="ltr"
                      className={
                        "font-semibold tabular-nums " +
                        (m.net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")
                      }
                      title={t("Income − expenses")}
                    >
                      {m.net > 0 ? "+" : ""}
                      {formatMoney(m.net)}
                    </span>
                  </div>

                  <Bar label={t("In")} value={m.income} max={max} color="bg-emerald-500" />
                  <Bar label={t("Spent")} value={m.expense} max={max} color="bg-rose-500" />
                  {/* only show the savings bar for months that had savings activity */}
                  {(m.saving > 0 || m.withdrawal > 0) && (
                    <Bar label={t("Saved")} value={m.saved} max={max} color="bg-sky-500" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Bar({ label, value, max, color }) {
  return (
    <div className="mt-1.5 flex items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400">
      <span className="w-12 shrink-0">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={"h-full rounded-full " + color}
          style={{ width: (Math.max(value, 0) / max) * 100 + "%" }}
        />
      </div>
      <span className="w-22 shrink-0 text-end tabular-nums">{formatMoney(value)}</span>
    </div>
  );
}

export default MonthlySummary;
