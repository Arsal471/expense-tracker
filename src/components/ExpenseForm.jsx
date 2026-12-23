import { useState, useRef, useEffect, useMemo } from "react";
import { categoriesFor, normalizeCategory, isLoan } from "../constants/categories";
import {
  validateExpense,
  formatMoney,
  getBalances,
  getLoanPeople,
  normalizePerson,
  isTouchDevice,
} from "../utils/helpers";
import { inputClass, labelClass, secondaryButton } from "../constants/styles";
import Icon from "./Icon";
import { currencyMark } from "../utils/currency";
import { t } from "../i18n";

// ♻️ One reusable form used in two places: AddExpense and EditExpenseModal
// initial          = starting values of the form (type, title, amount, category, customCategory, date)
// onSubmit         = called with the data when validation passes 📞
// onCancel         = (optional) shows a Cancel button
// resetAfterSubmit = true to clear the form after submit
// entries          = all entries — used to check savings and loan balances
// editingId        = id of the entry being edited (it's left out of those checks)
function ExpenseForm({ initial, submitLabel, onSubmit, onCancel, resetAfterSubmit, entries = [], editingId }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const titleRef = useRef(null);

  // 💻 Computer: put the cursor in Title straight away.
  // 📱 Phone: don't — focusing opens the keyboard and covers the screen.
  useEffect(() => {
    if (!isTouchDevice()) titleRef.current.focus();
  }, []);

  const isIncome = form.type === "income";
  const isSavings = form.type === "saving" || form.type === "withdrawal";
  const isWithdrawal = form.type === "withdrawal";
  const isLoanType = isLoan(form.type);
  const canHaveDueDate = form.type === "lend" || form.type === "borrow";
  const categories = categoriesFor(form.type);

  // Balances *without* the entry being edited (so its own amount counts as available)
  const others = useMemo(() => entries.filter((e) => e.id !== editingId), [entries, editingId]);
  const maxWithdraw = useMemo(() => getBalances(others).savings, [others]);
  const people = useMemo(() => getLoanPeople(others), [others]);

  // 🤝 Loan status with the person typed in the box
  const person = people.find((p) => p.name.toLowerCase() === form.category.trim().toLowerCase());

  // One change handler for every input.
  // [name] = computed key: updates whichever field matches the input's name
  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  }

  // Switching type also switches the category list
  function changeType(type) {
    if (type === form.type) return;
    // saving ⇄ withdrawal share the same pots, loan types share the person
    const sameGroup =
      (isSavings && (type === "saving" || type === "withdrawal")) || (isLoanType && isLoan(type));
    setForm({
      ...form,
      type,
      category: sameGroup ? form.category : isLoan(type) ? "" : categoriesFor(type)[0].name,
      customCategory: sameGroup ? form.customCategory : "",
    });
    setError("");
  }

  function handleSubmit(e) {
    e.preventDefault();

    const message = validateExpense(form); // 🚪 validation
    if (message) {
      setError(message);
      return;
    }

    const amount = Number(form.amount);

    // 🏦 can't take out more than what's in savings
    if (isWithdrawal && amount > maxWithdraw) {
      setError(t("You only have {0} in savings", formatMoney(maxWithdraw)));
      return;
    }

    // 🤝 can't repay / collect more than what's actually owed
    const name = form.category.trim();
    if (form.type === "repay") {
      const owe = person ? person.youOwe : 0;
      if (owe <= 0) return setError(t("You don't owe {0} anything", name));
      if (amount > owe) return setError(t("You only owe {0} {1}", name, formatMoney(owe)));
    }
    if (form.type === "collect") {
      const owed = person ? person.owedToYou : 0;
      if (owed <= 0) return setError(t("{0} doesn't owe you anything", name));
      if (amount > owed) return setError(t("{0} only owes you {1}", name, formatMoney(owed)));
    }

    let category = form.category;
    let title = form.title.trim();

    if (isLoanType) {
      category = normalizePerson(name, people.map((p) => p.name));
      // no note typed? make a readable title automatically
      if (title === "") {
        title = {
          borrow: `Loan from ${category}`,
          lend: `Loan to ${category}`,
          repay: `Repaid ${category}`,
          collect: `${category} repaid me`,
        }[form.type];
      }
    } else if (form.category === "Other" && form.customCategory.trim() !== "") {
      // "Other" + something typed → use the typed name (e.g. "Gym")
      category = normalizeCategory(form.customCategory, form.type);
    }

    setError("");
    const data = { type: form.type, title, amount, category, date: form.date };
    if (canHaveDueDate) data.dueDate = form.dueDate || "";
    onSubmit(data);

    if (resetAfterSubmit) {
      // keep the last type, category and date — handy when adding several in a row
      setForm({ ...form, title: "", amount: "", dueDate: "" });
      if (isTouchDevice()) {
        document.activeElement?.blur(); // 📱 close the keyboard after saving
      } else {
        titleRef.current.focus(); // 💻 ready for the next entry
      }
    }
  }

  // Text under the loan options: what this entry will do / what's owed
  function loanHint() {
    const name = form.category.trim();
    if (person && person.net > 0) return t("{0} owes you {1}", person.name, formatMoney(person.net));
    if (person && person.net < 0) return t("You owe {0} {1}", person.name, formatMoney(-person.net));
    if (person) return t("All settled with {0}", person.name);
    return {
      borrow: t("Adds to your current balance — you'll owe them"),
      lend: t("Takes from your current balance — they'll owe you"),
      repay: name ? t("You don't owe {0} anything yet", name) : t("Pick who you're paying back"),
      collect: name ? t("{0} doesn't owe you anything yet", name) : t("Pick who paid you back"),
    }[form.type];
  }

  const tabs = [
    { type: "expense", icon: "minus", label: t("Expense"), active: "text-rose-600 dark:text-rose-400", on: form.type === "expense" },
    { type: "income", icon: "plus", label: t("Income"), active: "text-emerald-600 dark:text-emerald-400", on: isIncome },
    { type: "saving", icon: "bank", label: t("Savings"), active: "text-sky-600 dark:text-sky-400", on: isSavings },
    { type: "borrow", icon: "swap", label: t("Loan"), active: "text-amber-600 dark:text-amber-400", on: isLoanType },
  ];

  const color = isLoanType ? "amber" : isSavings ? "sky" : isIncome ? "emerald" : "indigo";
  const buttonColor = {
    amber: "bg-amber-600 hover:bg-amber-700",
    sky: "bg-sky-600 hover:bg-sky-700",
    emerald: "bg-emerald-600 hover:bg-emerald-700",
    indigo: "bg-indigo-600 hover:bg-indigo-700",
  }[color];

  const buttonText =
    submitLabel ||
    {
      expense: t("Add Expense"),
      income: t("Add Income"),
      saving: t("Add to Savings"),
      withdrawal: t("Withdraw from Savings"),
      borrow: t("Save Loan Taken"),
      lend: t("Save Loan Given"),
      repay: t("Save Repayment"),
      collect: t("Save Money Received"),
    }[form.type];

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {/* 🔀 Expense / Income / Savings / Loan tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {tabs.map((tab) => (
          <button
            key={tab.type}
            type="button"
            // clicking the tab you're already in does nothing (keeps e.g. "withdraw" selected)
            onClick={() => (tab.on ? null : changeType(tab.type))}
            aria-pressed={tab.on}
            className={
              "flex min-h-10 items-center justify-center gap-1 rounded-lg text-xs font-semibold transition sm:text-sm " +
              (tab.on
                ? "bg-white  dark:bg-slate-900 " + tab.active
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200")
            }
          >
            <Icon name={tab.icon} className="text-base max-[379px]:hidden" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* 🏦 Savings: put money in, or take it out */}
      {isSavings && (
        <div className="space-y-1">
          <div className="flex gap-4 text-sm">
            {[
              { type: "saving", label: t("Add to savings") },
              { type: "withdrawal", label: t("Withdraw") },
            ].map((o) => (
              <label key={o.type} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="savingDirection"
                  checked={form.type === o.type}
                  onChange={() => changeType(o.type)}
                  className="accent-sky-600"
                />
                {o.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isWithdrawal
              ? t("Available in savings: {0}", formatMoney(maxWithdraw))
              : t("Moves money from your current balance into savings")}
          </p>
        </div>
      )}

      {/* 🤝 Loans: four kinds, then who it's with */}
      {isLoanType && (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[
              { type: "borrow", label: t("I borrowed") },
              { type: "lend", label: t("I lent") },
              { type: "repay", label: t("I repaid") },
              { type: "collect", label: t("They repaid me") },
            ].map((o) => (
              <label
                key={o.type}
                className={
                  "flex cursor-pointer items-center gap-1.5 rounded-xl border px-2 py-1.5 transition " +
                  (form.type === o.type
                    ? "border-amber-400 bg-amber-50 dark:border-amber-500/50 dark:bg-amber-500/10"
                    : "border-slate-200 dark:border-slate-700")
                }
              >
                <input
                  type="radio"
                  name="loanType"
                  checked={form.type === o.type}
                  onChange={() => changeType(o.type)}
                  className="accent-amber-600"
                />
                {o.label}
              </label>
            ))}
          </div>

          <div>
            <label className={labelClass} htmlFor="person">{t("Person")}</label>
            <input
              id="person"
              name="category"
              value={form.category}
              onChange={handleChange}
              maxLength={30}
              list="loan-people"
              autoComplete="off"
              placeholder={t("e.g. Ali, Uncle Rashid")}
              className={inputClass}
            />
            {/* 💡 suggestions from people you already have loans with */}
            <datalist id="loan-people">
              {people.map((p) => (
                <option key={p.name} value={p.name} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{loanHint()}</p>
          </div>
        </>
      )}

      <div>
        <label className={labelClass} htmlFor="title">
          {isLoanType ? t("Note") : t("Title")}
          {isLoanType && <span className="font-normal"> {t("(optional)")}</span>}
        </label>
        <input
          id="title"
          name="title"
          ref={titleRef}
          value={form.title}
          onChange={handleChange}
          placeholder={
            isLoanType
              ? t("e.g. For bike repair")
              : isSavings
                ? t("e.g. Monthly saving, Laptop fund")
                : isIncome
                  ? t("e.g. October salary, Client payment")
                  : t("e.g. Groceries, Bus fare")
          }
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass} htmlFor="amount">{t("Amount ({0})", currencyMark())}</label>
          <input
            id="amount"
            name="amount"
            type="number"
            inputMode="numeric"
            min="1"
            value={form.amount}
            onChange={handleChange}
            placeholder="500"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="date">{t("Date")}</label>
          <input
            id="date"
            name="date"
            type="date"
            value={form.date}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
      </div>

      {canHaveDueDate && (
        <div>
          <label className={labelClass} htmlFor="dueDate">{t("Due date (optional)")}</label>
          <input id="dueDate" name="dueDate" type="date" value={form.dueDate || ""} onChange={handleChange} className={inputClass} />
        </div>
      )}

      {!isLoanType && (
        <div>
          <label className={labelClass} htmlFor="category">
            {isSavings ? t("Savings pot") : isIncome ? t("Source") : t("Category")}
          </label>
          <select
            id="category"
            name="category"
            value={form.category}
            onChange={handleChange}
            className={inputClass}
          >
            {categories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.emoji} {t(c.name)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* ✍️ Only shown when "Other" is selected */}
      {!isLoanType && form.category === "Other" && (
        <div>
          <label className={labelClass} htmlFor="customCategory">
            {isSavings ? t("Pot name") : isIncome ? t("Source name") : t("Category name")}{" "}
            <span className="font-normal">{t("(optional)")}</span>
          </label>
          <input
            id="customCategory"
            name="customCategory"
            value={form.customCategory}
            onChange={handleChange}
            maxLength={20}
            placeholder={
              isSavings ? t("e.g. Hajj, Wedding, Car") : isIncome ? t("e.g. Rent received, Tuition") : t("e.g. Gym, Gifts, Rent")
            }
            autoFocus={!resetAfterSubmit && !isTouchDevice()}
            className={inputClass}
          />
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          {t(error)}
        </p>
      )}

      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton + " flex-1"}>
            {t("Cancel")}
          </button>
        )}
        <button
          type="submit"
          className={
            "flex-1 rounded-xl px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.98] " +
            buttonColor
          }
        >
          {buttonText}
        </button>
      </div>
    </form>
  );
}

export default ExpenseForm;
