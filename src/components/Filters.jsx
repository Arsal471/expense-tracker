import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVING_CATEGORIES } from "../constants/categories";
import { formatMonth } from "../utils/helpers";
import Icon from "./Icon";
import { t } from "../i18n";

// each type: its name, icon, colour when chosen, colour when not
const TYPES = {
  all: [t("All"), "menu", "bg-indigo-600 dark:bg-indigo-300", "bg-indigo-200/70 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200"],
  expense: [t("Expenses"), "minus", "bg-rose-600 dark:bg-rose-300", "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"],
  income: [t("Income"), "plus", "bg-emerald-600 dark:bg-emerald-300", "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"],
  savings: [t("Savings"), "bank", "bg-amber-600 dark:bg-amber-300", "bg-amber-200 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"],
  loans: [t("Loans"), "swap", "bg-violet-600 dark:bg-violet-300", "bg-violet-100 text-violet-700 dark:bg-violet-500/25 dark:text-violet-300"],
};
const pickerClass = "flex min-h-11 items-center gap-1.5 rounded-2xl ps-3 focus-within:ring-2 focus-within:ring-indigo-500 ";
const selectClass = "min-h-11 min-w-0 flex-1 bg-transparent pe-1 text-sm font-semibold outline-none [&_*]:bg-white [&_*]:text-slate-900 dark:[&_*]:bg-slate-900 dark:[&_*]:text-slate-100";

// Filter state lives in the parent: this only shows it and reports changes
//   months            ["2026-12", ...] that have entries
//   customCategories  { expense: ["Gym"], income: ["Tuition"], savings: ["Hajj"] }: the user's own names
//   loanPeople        ["Ali", "Sara"]: everyone with loan entries
function Filters({ type, category, month, months, customCategories, loanPeople, onTypeChange, onCategoryChange, onMonthChange, onReset }) {
  const isFiltered = type !== "all" || category !== "All" || month !== "";
  const has = (kind) => type === "all" || type === kind;

  // "Other" is in three lists but is one choice
  const groups = [
    has("expense") && [t("Expenses"), [...EXPENSE_CATEGORIES.map((c) => c.name), ...customCategories.expense]],
    has("income") && [t("Income"), [...INCOME_CATEGORIES.map((c) => c.name).filter((n) => type !== "all" || n !== "Other"), ...customCategories.income]],
    has("savings") && [t("Savings"), [...SAVING_CATEGORIES.map((c) => c.name).filter((n) => type !== "all" || n !== "Other"), ...customCategories.savings]],
    has("loans") && loanPeople.length > 0 && [t("Loans (people)"), loanPeople],
  ].filter(Boolean);

  return (
    <div className="space-y-2.5">
      <div role="group" aria-label={t("Type")} className="grid grid-cols-5 gap-1.5">
        {Object.entries(TYPES).map(([key, [label, icon, on, off]]) => (
          <button key={key} aria-pressed={type === key} onClick={() => type !== key && onTypeChange(key)} className={"flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold transition active:scale-[0.97] max-[359px]:text-[11px] " + (type === key ? on + " text-white shadow-md dark:text-slate-950" : off)}>
            <Icon name={icon} className="text-lg" /> {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className={pickerClass + "bg-indigo-200/70 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200"}>
          <Icon name="calendar" className="text-lg" />
          <select aria-label={t("Month")} value={month} onChange={(e) => onMonthChange(e.target.value)} className={selectClass}>
            <option value="">{t("All months")}</option>
            {months.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
          </select>
        </label>
        <label className={pickerClass + "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-300"}>
          <Icon name={type === "loans" ? "user" : "wallet"} className="text-lg" />
          <select aria-label={type === "loans" ? t("Person") : t("Category")} value={category} onChange={(e) => onCategoryChange(e.target.value)} className={selectClass}>
            <option value="All">{type === "loans" ? t("Everyone") : t("All categories")}</option>
            {groups.map(([label, names]) => (
              <optgroup key={label} label={label}>
                {names.map((name) => <option key={name} value={name}>{loanPeople === names ? name : t(name)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      {isFiltered && (
        <button onClick={onReset} className="min-h-10 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><Icon name="close" /> {t("Clear filters")}</button>
      )}
    </div>
  );
}

export default Filters;
