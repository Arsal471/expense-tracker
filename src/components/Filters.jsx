import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVING_CATEGORIES } from "../constants/categories";
import { inputClass, pillClass } from "../constants/styles";
import { formatMonth } from "../utils/helpers";
import Icon from "./Icon";
import { t } from "../i18n";

const TYPES = { all: t("All"), expense: t("Expenses"), income: t("Income"), savings: t("Savings"), loans: t("Loans") };
const selectClass = inputClass + " min-h-10 py-1.5! text-sm!";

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
      <div role="group" aria-label={t("Type")} className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        {Object.entries(TYPES).map(([key, label]) => (
          <button key={key} aria-pressed={type === key} onClick={() => type !== key && onTypeChange(key)} className={pillClass(type === key) + " shrink-0"}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <select aria-label={t("Month")} value={month} onChange={(e) => onMonthChange(e.target.value)} className={selectClass}>
          <option value="">{t("All months")}</option>
          {months.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </select>
        <select aria-label={type === "loans" ? t("Person") : t("Category")} value={category} onChange={(e) => onCategoryChange(e.target.value)} className={selectClass}>
          <option value="All">{type === "loans" ? t("Everyone") : t("All categories")}</option>
          {groups.map(([label, names]) => (
            <optgroup key={label} label={label}>
              {names.map((name) => <option key={name} value={name}>{loanPeople === names ? name : t(name)}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {isFiltered && (
        <button onClick={onReset} className="min-h-10 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><Icon name="close" /> {t("Clear filters")}</button>
      )}
    </div>
  );
}

export default Filters;
