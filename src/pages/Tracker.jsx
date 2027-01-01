import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import BackupControls from "../components/BackupControls";
import BottomSheet from "../components/BottomSheet";
import CloudError from "../components/CloudError";
import Filters from "../components/Filters";
import Icon from "../components/Icon";
import { OptionList } from "../components/KhataActions";
import Loading from "../components/Loading";
import { LoanSheet } from "../components/LoanSheet";
import LoansTab from "../components/LoansTab";
import MoneyRow from "../components/MoneyRow";
import MoneySheet from "../components/MoneySheet";
import MonthChart from "../components/MonthChart";
import MonthlySummary from "../components/MonthlySummary";
import { SelectBar } from "../components/SelectBar";
import { useAuth } from "../context/AuthContext";
import * as store from "../data/expenses";
import { useSelection } from "../hooks/useSelection";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { today, startOfWeek, formatDate, formatMoney, sumBy, getBalances, getLoanPeople } from "../utils/helpers";
import { getLoans, paymentsOf } from "../utils/loans";
import { makeFile } from "../utils/makeFile";
import { showDone, showNotice } from "../utils/notice";
import { amountClass, cardClass, gotButton, iconButton, inButton, outButton, tabClass } from "../constants/styles";
import { isBuiltInCategory, isLoan } from "../constants/categories";
import { ask, listed } from "../utils/ask";
import { t, tAuto } from "../i18n";

const FIRST = 4; // entries in the box. The others open under it as a grid
const PAGE = 30; // entries added by "See all" and "Show more"
const moreClass = "min-h-11 w-full text-sm font-semibold text-indigo-600 dark:text-indigo-300";
const VIEWS = { entries: t("Entries"), months: t("By month"), chart: t("Chart"), loans: t("Loans") };
const ADDED = { expense: t("Expense saved"), income: t("Income saved"), saving: t("Put in savings"), withdrawal: t("Taken out of savings") };

const paymentsText = (list) => t("Also deletes the payments of the loan: {0}", formatMoney(list.reduce((sum, e) => sum + e.amount, 0)));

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

  // 🔍 Filter state. A tap on a category in the chart on Home comes with { category, month }
  const picked = useLocation().state;
  const [typeFilter, setTypeFilter] = useState(picked ? "expense" : "all"); // "all" | "expense" | "income" | "savings" | "loans"
  const [categoryFilter, setCategoryFilter] = useState(picked?.category || "All");
  const [monthFilter, setMonthFilter] = useState(picked?.month || ""); // "" = all months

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

  const months = useMemo(() => [...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse(), [expenses]);
  const selection = useSelection(filteredExpenses.map((e) => e.id));

  const [chartMonth, setChartMonth] = useState(thisMonth);
  const [openId, setOpenId] = useState(null); // the row that is open
  const [limit, setLimit] = useState(0); // how many of the others are open

  // Home opens /personal?new=1 to write an expense: the form is open at once
  const [params, setParams] = useSearchParams();
  const view = VIEWS[params.get("view")] ? params.get("view") : "entries"; // in the URL, so a notification can open Loans
  const setView = (key) => setParams(key === "entries" ? {} : { view: key }, { replace: true });
  const navigate = useNavigate();
  const [opened, setSheet] = useState(null); // null | { add: type } | { edit: entry } | { more: true }
  const sheet = opened || (params.has("new") ? { add: "expense" } : null);

  function close() {
    setSheet(null);
    if (params.has("new")) setParams({}, { replace: true });
  }

  function handleAdd(data) {
    const undo = addWithUndo(uid, data);
    close();
    navigator.vibrate?.(30); // tiny buzz on Android phones (ignored elsewhere)
    showDone(ADDED[data.type] + " · " + formatMoney(data.amount), [undo]);
  }

  function handleEdit(data) {
    store.updateEntry(uid, sheet.edit.id, data);
    close();
    showDone(t("Changes saved"));
  }

  // Deletes at once and offers Undo, like the other pages
  function remove(list, text) {
    store.clearEntries(uid, list);
    showNotice({ text, seconds: 12, action: { label: t("Undo"), onClick: () => store.importEntries(uid, list) } });
  }

  // The payments of these loans: they go too, like in the Loans tab
  function loanPayments(list) {
    const ids = list.map((e) => e.id);
    const loans = [...getLoans(expenses, "lent"), ...getLoans(expenses, "borrowed")].filter((l) => ids.includes(l.id));
    return paymentsOf(loans).filter((e) => !ids.includes(e.id));
  }

  async function handleDelete(entry) {
    const payments = loanPayments([entry]);
    if (payments.length > 0) {
      const text = t("Delete this loan of {0} and its payments?", formatMoney(entry.amount));
      if (await ask({ text, detail: [entry.category, paymentsText(payments)].join(" · ") })) remove([entry, ...payments], t("Loan deleted"));
      return;
    }
    if (await ask({ text: t("Delete this entry of {0}?", formatMoney(entry.amount)), detail: [tAuto(entry.title), formatDate(entry.date)].join(" · ") })) remove([entry], t("Entry deleted"));
  }

  async function handleDeleteMany() {
    const chosen = expenses.filter((e) => selection.picked.includes(e.id));
    const payments = loanPayments(chosen);
    const detail = [listed(chosen.map((e) => tAuto(e.title))), payments.length > 0 && paymentsText(payments)].filter(Boolean).join(" · ");
    if (!(await ask({ text: t("Delete the selected entries ({0})?", chosen.length), detail }))) return;
    const list = [...chosen, ...payments];
    remove(list, t("Entries deleted ({0})", list.length));
    selection.stop();
  }

  async function handleClearAll() {
    close();
    if (await ask({ text: t("Delete ALL entries (income, expenses, savings and loans)?"), detail: t("{0} entries", expenses.length), yes: t("Delete all") })) remove(expenses, t("Entries deleted ({0})", expenses.length));
  }

  // 📄 PDF report of whatever the filters currently show.
  // import() loads the PDF library only when the button is clicked (keeps the app fast).
  const [exporting, setExporting] = useState(false);

  async function handleDownloadPdf() {
    close();
    setExporting(true);
    await makeFile(async () => {
      const { downloadReport } = await import("../utils/pdfReport");
      downloadReport({
        expenses: filteredExpenses,
        typeFilter,
        categoryFilter,
        monthFilter,
        userName,
        email,
      });
    });
    setExporting(false);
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

  // Changing the type resets the category (it may not exist in the new type)
  function changeTypeFilter(type) {
    setTypeFilter(type);
    setCategoryFilter("All");
  }

  function resetFilters() {
    setTypeFilter("all");
    setCategoryFilter("All");
    setMonthFilter("");
  }

  if (loading) {
    return <Loading text={t("Loading your data...")} />;
  }

  const editing = sheet?.edit;
  const loanSide = editing?.type === "lend" ? "lent" : editing?.type === "borrow" ? "borrowed" : null;
  const others = filteredExpenses.slice(FIRST);
  const grid = selection.on ? others : others.slice(0, limit);
  const row = (e, tile) => (
    <MoneyRow key={e.id} tile={tile} entry={e} open={openId === e.id} onToggle={() => setOpenId(openId === e.id ? null : e.id)} selection={selection} onEdit={() => setSheet({ edit: e })} onDelete={() => handleDelete(e)} />
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <CloudError error={error} />
      {migrated > 0 && (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {t("{0} old entries from this device were moved to the cloud. They now sync on all your devices.", migrated)}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">{t("Personal")}</h1>
        <button onClick={() => setSheet({ more: true })} aria-label={t("More")} className={iconButton + " -me-2.5"}><Icon name="menu" /></button>
      </div>

      {/* 💰 What there is now, then this month */}
      <section className={cardClass}>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t("Your money now")}</p>
        <p className={amountClass + (balances.total < 0 ? "text-rose-600 dark:text-rose-400" : "")}>{formatMoney(balances.total)}</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t("In hand {0}", formatMoney(balances.current))} · {t("Savings {0}", formatMoney(balances.savings))}</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <Stat label={t("Income this month")} value={monthIncome} color="text-emerald-600 dark:text-emerald-400" />
          <Stat label={t("Spent this month")} value={monthExpense} color="text-rose-600 dark:text-rose-400" />
          <Stat label={t("Spent this week")} value={weekExpense} color="text-rose-600 dark:text-rose-400" />
        </dl>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        <button onClick={() => setSheet({ add: "expense" })} className={outButton}><Icon name="minus" className="max-[359px]:hidden" /> {t("Expense")}</button>
        <button onClick={() => setSheet({ add: "income" })} className={inButton}><Icon name="plus" className="max-[359px]:hidden" /> {t("Income")}</button>
        <button onClick={() => setSheet({ add: "saving" })} className={gotButton}><Icon name="bank" className="max-[359px]:hidden" /> {t("Savings")}</button>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 min-[360px]:gap-4 dark:border-slate-800">
        {Object.entries(VIEWS).map(([key, label]) => (
          <button key={key} aria-pressed={view === key} onClick={() => { setView(key); selection.stop(); }} className={tabClass(view === key)}>{label}</button>
        ))}
      </div>

      {view === "loans" ? (
        <LoansTab />
      ) : expenses.length === 0 ? (
        <div className={cardClass + " py-8 text-center"}>
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-indigo-100 text-2xl text-indigo-600 dark:bg-slate-800 dark:text-indigo-300"><Icon name="wallet" /></span>
          <p className="mt-3 text-lg font-bold">{t("Write your first entry")}</p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">{t("Tap Expense when you spend, and Income when you get money. The app does the maths.")}</p>
        </div>
      ) : view === "chart" ? (
        <MonthChart
          expenses={expenses}
          month={chartMonth}
          onMonthChange={setChartMonth}
          onPick={(category) => { setTypeFilter("expense"); setCategoryFilter(category); setMonthFilter(chartMonth); setView("entries"); }}
        />
      ) : view === "months" ? (
        <>
          <MonthlySummary expenses={expenses} selectedMonth={monthFilter} onSelectMonth={(m) => { resetFilters(); setMonthFilter(m); setView("entries"); }} />
          <Link to="/summary" className="flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><Icon name="chart" /> {t("Spending and charts")}</Link>
        </>
      ) : (
        <section className="space-y-3">
          <Filters
            type={typeFilter}
            category={categoryFilter}
            month={monthFilter}
            months={months}
            customCategories={customCategories}
            loanPeople={loanPeopleNames}
            onTypeChange={changeTypeFilter}
            onCategoryChange={setCategoryFilter}
            onMonthChange={setMonthFilter}
            onReset={resetFilters}
          />
          {selection.on && <SelectBar selection={selection} onDelete={handleDeleteMany} />}
          {filteredExpenses.length === 0 ? (
            <p className={cardClass + " text-center text-slate-600 dark:text-slate-300"}>{t("No entries match these filters")}</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <Shown list={filteredExpenses} type={typeFilter} />
                {!selection.on && <span className="-my-2 shrink-0"><SelectBar selection={selection} /></span>}
              </div>
              <div className={cardClass + " px-1.5 py-1"}>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">{filteredExpenses.slice(0, FIRST).map((e) => row(e, false))}</ul>
                {others.length > 0 && !selection.on && (
                  <button aria-expanded={limit > 0} onClick={() => { setLimit(limit > 0 ? 0 : PAGE); setOpenId(null); }} className={moreClass + " border-t border-slate-200 dark:border-slate-800"}>
                    {limit > 0 ? t("Show less") : t("See all ({0})", filteredExpenses.length)} <Icon name="chevron" className={"transition " + (limit > 0 ? "rotate-180" : "")} />
                  </button>
                )}
              </div>
              {grid.length > 0 && <ul className="grid grid-flow-dense grid-cols-2 gap-2.5 sm:grid-cols-3">{grid.map((e) => row(e, true))}</ul>}
              {grid.length > 0 && grid.length < others.length && (
                <button onClick={() => setLimit(limit + PAGE)} className={moreClass}>{t("Show more ({0})", others.length - grid.length)}</button>
              )}
            </>
          )}
        </section>
      )}

      {sheet?.add && <MoneySheet type={sheet.add} custom={customCategories} entries={expenses} onSave={handleAdd} onClose={close} />}
      {editing && !loanSide && <MoneySheet type={editing.type} editing={editing} custom={customCategories} entries={expenses} onSave={handleEdit} onClose={close} />}
      {loanSide && <LoanSheet side={loanSide} loan={getLoans(expenses, loanSide).find((l) => l.id === editing.id)} people={loanPeopleNames} onSubmit={handleEdit} onDelete={() => { close(); handleDelete(editing); }} onClose={close} />}
      {sheet?.more && (
        <BottomSheet title={t("More")} onClose={close}>
          <OptionList
            options={[
              filteredExpenses.length > 0 && { icon: "pdf", title: exporting ? t("Preparing...") : t("Download PDF"), text: t("The entries that are in the list now"), onClick: handleDownloadPdf },
              { icon: "chart", title: t("Spending and charts"), onClick: () => navigate("/summary") },
            ].filter(Boolean)}
          />
          <BackupControls uid={uid} entries={expenses} onImport={(list) => store.importEntries(uid, list)} onDone={close} />
          {expenses.length > 0 && <OptionList options={[{ icon: "trash", title: t("Clear all"), text: t("Deletes every personal entry, loans too"), danger: true, onClick: handleClearAll }]} />}
        </BottomSheet>
      )}
    </div>
  );
}

// "12 entries" and what they add up to, in the words of the chosen type
function Shown({ list, type }) {
  const sum = getBalances(list);
  const parts = {
    all: [t("Income {0}", formatMoney(sum.income)), t("Spent {0}", formatMoney(sum.expense))],
    expense: [t("Spent {0}", formatMoney(sum.expense))],
    income: [t("Income {0}", formatMoney(sum.income))],
    savings: [t("Savings {0}", formatMoney(sum.savings))],
    loans: [t("You will get") + " " + formatMoney(sum.owedToYou), t("You will give") + " " + formatMoney(sum.youOwe)],
  }[type];
  return <p className="text-sm text-slate-500 dark:text-slate-400">{[list.length === 1 ? t("1 entry") : t("{0} entries", list.length), ...parts].join(" · ")}</p>;
}

function Stat({ label, value, color }) {
  return (
    <div className="flex min-w-0 flex-col justify-between">
      <dt className="text-[13px] leading-tight text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={"font-bold break-words tabular-nums " + color}>{formatMoney(value)}</dd>
    </div>
  );
}

// Saves a new entry and returns the Undo button for it
function addWithUndo(uid, data) {
  const id = Date.now();
  store.addEntry(uid, { id, ...data });
  return { label: t("Undo"), onClick: () => store.deleteEntry(uid, id) };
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
