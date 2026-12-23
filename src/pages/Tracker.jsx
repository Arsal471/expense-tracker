import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import Balance from "../components/Balance";
import ExpenseList from "../components/ExpenseList";
import AddExpense from "../components/AddExpense";
import Filters from "../components/Filters";
import MonthlySummary from "../components/MonthlySummary";
import LoansSummary from "../components/LoansSummary";
import BackupControls from "../components/BackupControls";
import { showNotice } from "../utils/notice";
import Toast from "../components/Toast";
import { cleanEntry } from "../utils/backup";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import * as store from "../data/expenses";
import { today, startOfWeek, formatDate, formatMoney, formatMonth, sumBy, getBalances, getLoanPeople } from "../utils/helpers";
import { cardClass } from "../constants/styles";
import { isBuiltInCategory, isLoan } from "../constants/categories";
import Icon from "../components/Icon";
import { ask, listed } from "../utils/ask";
import { t, tAuto } from "../i18n";
import Loading from "../components/Loading";
import CloudError from "../components/CloudError";

// Entry shape: { id, type, title, amount, category, date }
// type: "expense" | "income" | "saving" | "withdrawal" | "borrow" | "lend" | "repay" | "collect"
// (for loans, category = the person's name)
// ☁️ Entries live in Firestore (users/<uid>/expenses) and sync across devices.

function Tracker({ uid, userName, email }) {
  const { items, loading, error } = useUserCollection(uid, "expenses");
  // strip Firestore's docId so entries look exactly like before
  const expenses = useMemo(
    // eslint-disable-next-line no-unused-vars
    () => items.map(({ docId, ...e }) => cleanEntry(e)),
    [items],
  );

  // 📦 First time on this device: move old localStorage data to the cloud
  const [migrated, setMigrated] = useState(0);
  useEffect(() => {
    store.migrateLocalEntries(uid, cleanEntry).then(setMigrated).catch((err) => console.error(err));
  }, [uid]);

  // 🔍 Filter state
  const [typeFilter, setTypeFilter] = useState("all"); // "all" | "expense" | "income" | "savings" | "loans"
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState(""); // "" = all months

  // 💰 { total, current, savings, ... } — see getBalances() in helpers.js
  const balances = useMemo(() => getBalances(expenses), [expenses]);

  // 🤝 Loan balance per person
  const loanPeople = useMemo(() => getLoanPeople(expenses), [expenses]);
  const loanPeopleNames = useMemo(
    () => loanPeople.map((p) => p.name).sort((a, b) => a.localeCompare(b)),
    [loanPeople],
  );

  // 📅 This month's income and expenses
  const thisMonth = today().slice(0, 7);
  const { monthIncome, monthExpense } = useMemo(() => {
    const inMonth = expenses.filter((e) => e.date.startsWith(thisMonth));
    return { monthIncome: sumBy(inMonth, "income"), monthExpense: sumBy(inMonth, "expense") };
  }, [expenses, thisMonth]);

  // 🗓️ Spent this week = expenses from Monday up to today
  // Dates are "YYYY-MM-DD" strings, so normal string comparison (>=, <=) works
  const weekStart = startOfWeek();
  const weekExpense = useMemo(() => {
    const end = today();
    return sumBy(
      expenses.filter((e) => e.date >= weekStart && e.date <= end),
      "expense",
    );
  }, [expenses, weekStart]);

  // Apply filters + sort newest first
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter(
        (e) =>
          (typeFilter === "all" ||
            e.type === typeFilter ||
            // "savings" shows both money put in and money taken out
            (typeFilter === "savings" && (e.type === "saving" || e.type === "withdrawal")) ||
            (typeFilter === "loans" && isLoan(e.type))) &&
          (categoryFilter === "All" || e.category === categoryFilter) &&
          (monthFilter === "" || e.date.startsWith(monthFilter)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }, [expenses, typeFilter, categoryFilter, monthFilter]);

  // Summary of what's shown:
  //   Savings filter → net saved, Loans filter → net owed to you, otherwise income − expenses
  const shown = getBalances(filteredExpenses);
  const showingSavings = typeFilter === "savings";
  const showingLoans = typeFilter === "loans";
  const filteredNet = showingSavings
    ? shown.savings
    : showingLoans
      ? shown.owedToYou - shown.youOwe
      : shown.income - shown.expense;

  // Home opens /personal?new=1 to write an expense: go straight to the form
  const [params] = useSearchParams();
  const formRef = useRef(null);
  const toForm = params.has("new");
  useEffect(() => {
    if (toForm && !loading) formRef.current?.scrollIntoView({ block: "start" });
  }, [toForm, loading]);

  // data = { type, title, amount, category, date } (from ExpenseForm)
  // 🔔 Toast after saving: { entry, action, key } or null
  const [toast, setToast] = useState(null);
  const hideToast = useCallback(() => setToast(null), []);

  function notify(entry, action) {
    setToast({ entry, action, key: Date.now() });
    navigator.vibrate?.(30); // 📳 tiny buzz on Android phones (ignored elsewhere)
  }

  const addExpense = useCallback((data) => {
    store.addEntry(uid, { id: Date.now(), ...data });
    notify(data, "added");
  }, [uid]);

  const importEntries = useCallback((entries) => {
    store.importEntries(uid, entries);
  }, [uid]);

  const deleteExpense = useCallback(async (id) => {
    const entry = expenses.find((e) => e.id === id);
    if (!entry) return;
    if (!(await ask({ text: t("Delete this entry of {0}?", formatMoney(entry.amount)), detail: [tAuto(entry.title), formatDate(entry.date)].join(" · ") }))) return;
    store.deleteEntry(uid, id);
    showNotice({ text: t("Entry deleted"), action: { label: t("Undo"), onClick: () => store.addEntry(uid, entry) } });
  }, [uid, expenses]);

  // Returns true when they were deleted
  const deleteMany = useCallback(async (ids) => {
    const list = expenses.filter((e) => ids.includes(e.id));
    if (!(await ask({ text: t("Delete the selected entries ({0})?", list.length), detail: listed(list.map((e) => tAuto(e.title))) }))) return false;
    store.clearEntries(uid, list);
    showNotice({ text: t("Entries deleted ({0})", list.length), action: { label: t("Undo"), onClick: () => store.importEntries(uid, list) } });
    return true;
  }, [uid, expenses]);

  const editExpense = useCallback((id, data) => {
    store.updateEntry(uid, id, data);
    notify(data, "updated");
  }, [uid]);

  // 📄 PDF report of whatever the filters currently show.
  // import() loads the PDF library only when the button is clicked (keeps the app fast).
  const [exporting, setExporting] = useState(false);

  async function handleDownloadPdf() {
    setExporting(true);
    try {
      const { downloadReport } = await import("../utils/pdfReport");
      downloadReport({
        expenses: filteredExpenses,
        typeFilter,
        categoryFilter,
        monthFilter,
        userName,
        email,
      });
    } finally {
      setExporting(false);
    }
  }

  // Custom category names in use, per type (Set removes duplicates)
  // e.g. { expense: ["Gym", "Rent"], income: ["Tuition"], savings: ["Hajj"] }
  const customCategories = useMemo(() => {
    const customFor = (...types) =>
      [...new Set(expenses.filter((e) => types.includes(e.type)).map((e) => e.category))]
        .filter((name) => !isBuiltInCategory(name, types[0]))
        .sort();
    return {
      expense: customFor("expense"),
      income: customFor("income"),
      savings: customFor("saving", "withdrawal"),
    };
  }, [expenses]);

  // 🤝 Click a person in the Loans box → show only their loan entries
  const selectPerson = useCallback((name) => {
    setTypeFilter(name ? "loans" : "all");
    setCategoryFilter(name || "All");
  }, []);

  // Changing the type resets the category (it may not exist in the new type)
  const changeTypeFilter = useCallback((type) => {
    setTypeFilter(type);
    setCategoryFilter("All");
  }, []);

  const resetFilters = useCallback(() => {
    setTypeFilter("all");
    setCategoryFilter("All");
    setMonthFilter("");
  }, []);

  if (loading) {
    return <Loading text={t("Loading your data...")} />;
  }

  return (
    <>
      <Toast toast={toast} onDone={hideToast} />
      <CloudError error={error} />
      {migrated > 0 && (
        <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {t("{0} old entries from this device were moved to the cloud. They now sync on all your devices.", migrated)}
        </p>
      )}
      <Balance
        total={balances.total}
        current={balances.current}
        savings={balances.savings}
        monthIncome={monthIncome}
        monthExpense={monthExpense}
        weekExpense={weekExpense}
        weekStart={weekStart}
        monthName={formatMonth(thisMonth)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* ⬅️ Left column */}
        <div className="space-y-6">
          <div ref={formRef} className="scroll-mt-4"><AddExpense onAdd={addExpense} entries={expenses} /></div>
          <LoansSummary
            people={loanPeople}
            youOwe={balances.youOwe}
            owedToYou={balances.owedToYou}
            selectedPerson={typeFilter === "loans" ? categoryFilter : ""}
            onSelectPerson={selectPerson}
          />
          <MonthlySummary
            expenses={expenses}
            selectedMonth={monthFilter}
            onSelectMonth={setMonthFilter}
          />
        </div>

        {/* ➡️ Right column */}
        <section className={cardClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight">
              {t("Transactions")}
            </h2>
            <div className="flex items-center gap-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {filteredExpenses.length === 1 ? t("1 entry") : t("{0} entries", filteredExpenses.length)} ·{" "}
                <span
                  dir="ltr"
                  className={
                    "inline-block font-semibold " +
                    (showingSavings
                      ? "text-sky-600 dark:text-sky-400"
                      : filteredNet >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400")
                  }
                  title={
                    showingSavings
                      ? t("Saved − withdrawn for the entries shown")
                      : showingLoans
                        ? t("Owed to you − you owe (for the entries shown)")
                        : t("Income − expenses for the entries shown")
                  }
                >
                  {filteredNet > 0 ? "+" : ""}
                  {formatMoney(filteredNet)}
                </span>
              </p>
              <button
                onClick={handleDownloadPdf}
                disabled={filteredExpenses.length === 0 || exporting}
                title={t("Download a PDF of the entries shown below")}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {exporting ? t("Preparing...") : <><Icon name="download" /> PDF</>}
              </button>
            </div>
          </div>

          <Filters
            type={typeFilter}
            category={categoryFilter}
            month={monthFilter}
            customCategories={customCategories}
            loanPeople={loanPeopleNames}
            onTypeChange={changeTypeFilter}
            onCategoryChange={setCategoryFilter}
            onMonthChange={setMonthFilter}
            onReset={resetFilters}
          />

          <ExpenseList
            expenses={filteredExpenses}
            allEntries={expenses}
            hasAnyExpense={expenses.length > 0}
            onDelete={deleteExpense}
            onDeleteMany={deleteMany}
            onEdit={editExpense}
          />

          {/* 💾 Backup / Restore on the left, Clear All on the right */}
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <BackupControls uid={uid} entries={expenses} onImport={importEntries} />
            {expenses.length > 0 && (
              <button
                onClick={async () => {
                  if (await ask({ text: t("Delete ALL entries (income, expenses, savings and loans)? This cannot be undone."), yes: t("Delete all") })) {
                    store.clearEntries(uid, expenses);
                  }
                }}
                className="rounded-xl px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Icon name="trash" /> {t("Clear all")}
              </button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

// key={user.uid}: remount Tracker when the user changes (so one user never sees another's data)
function TrackerPage() {
  const { user } = useAuth();
  return (
    <Tracker
      key={user.uid}
      uid={user.uid}
      userName={user.displayName || user.email.split("@")[0]}
      email={user.email}
    />
  );
}

export default TrackerPage;
