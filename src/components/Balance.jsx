import { formatMoney, formatDate } from "../utils/helpers";
import { gaveTint, gotTint, oweTint } from "../constants/styles";
import { t } from "../i18n";

// Where your money is (total = current + savings), then this month / this week.
// Values come from the parent via props.
function Balance({ total, current, savings, monthIncome, monthExpense, weekExpense, weekStart, monthName }) {
  // "2026-10-12" → "12 Oct" (drop the year — it's always this week)
  const since = formatDate(weekStart).split(" ").slice(0, 2).join(" ");

  return (
    <section className="mb-8 lg:flex lg:items-start lg:justify-between lg:gap-12">
      <div className="min-w-0">
        <p className="text-[15px] text-slate-500 dark:text-slate-400">{t("Total balance")}</p>
        <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (total < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
          {formatMoney(total)}
        </p>
      </div>

      <div className="mt-4 lg:mt-0 lg:w-[560px]">
        <div className="grid grid-cols-2 gap-1">
          <div className={"rounded-s-2xl rounded-e p-4 " + (current < 0 ? oweTint : gaveTint)}>
            <p className="text-sm">{t("Current")}</p>
            <p className="text-[22px] leading-tight font-bold tracking-tight tabular-nums">{formatMoney(current)}</p>
          </div>
          <div className={"rounded-s rounded-e-2xl p-4 " + gotTint}>
            <p className="text-sm">{t("Savings")}</p>
            <p className="text-[22px] leading-tight font-bold tracking-tight tabular-nums">{formatMoney(savings)}</p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3">
          <Stat label={t("Income")} hint={monthName} value={monthIncome} color="text-emerald-600 dark:text-emerald-400" />
          <Stat label={t("Expenses")} hint={monthName} value={monthExpense} color="text-rose-600 dark:text-rose-400" />
          <Stat label={t("This week")} hint={t("Spent since {0}", since)} value={weekExpense} color="text-rose-600 dark:text-rose-400" />
        </dl>
      </div>
    </section>
  );
}

function Stat({ label, hint, value, color }) {
  return (
    <div>
      <dt className="text-[13px] font-medium text-slate-500 dark:text-slate-400" title={hint}>{label}</dt>
      <dd className={"font-bold tabular-nums sm:text-lg " + color}>{formatMoney(value)}</dd>
      <dd className="text-xs text-slate-500 dark:text-slate-400">{t(hint)}</dd>
    </div>
  );
}

export default Balance;
