import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addCustomer } from "../data/khata";
import { getCustomerBalances, getKhataTotals, kindOf, PARTY } from "../utils/khata";
import { getCashFlows, cashSummary, sumExpenses } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, today } from "../utils/helpers";
import { cardClass, headingClass, iconButton, inputClass, pillClass } from "../constants/styles";
import Icon from "../components/Icon";

// 📒 Digital Khata: all customers with their balances
function KhataPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useUserCollection(uid, "khata");
  const business = useUserCollection(uid, "business");
  const [kind, setKind] = useState("all"); // all | customer | supplier

  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false); // search box open?
  const [picking, setPicking] = useState(null); // null | "gave" | "got": choosing who the entry is for
  const listRef = useRef(null);

  // The filter lives in the URL, so the bell in the header can open /khata?filter=due
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") || "all"; // all | lena | dena | settled | due
  const setFilter = (value) => setParams(value === "all" ? {} : { filter: value }, { replace: true });

  const [adding, setAdding] = useState(false);

  const list = useMemo(
    () => getCustomerBalances(customers.items, entries.items),
    [customers.items, entries.items],
  );
  const totals = useMemo(() => getKhataTotals(list), [list]);

  // 💵 Today's cash and expenses (see utils/business.js)
  const todayStats = useMemo(() => {
    const t = today();
    const flows = getCashFlows(business.items, entries.items, customers.items);
    return { ...cashSummary(flows, t, t), expenses: sumExpenses(business.items, t, t) };
  }, [business.items, entries.items, customers.items]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list
      .filter((c) => kind === "all" || kindOf(c) === kind)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone || "").replace(/\D/g, "").includes(q.replace(/\D/g, "") || "~"))
      .filter(
        (c) =>
          filter === "all" ||
          (filter === "lena" && c.balance > 0) ||
          (filter === "dena" && c.balance < 0) ||
          (filter === "settled" && c.balance === 0) ||
          (filter === "due" && hasDue(c)),
      )
      .sort((a, b) =>
        filter === "due"
          ? a.dueDate.localeCompare(b.dueDate) // most overdue first
          : Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name),
      );
  }, [list, search, filter, kind]);

  function toggleSearch() {
    setSearching(!searching);
    if (searching) setSearch("");
  }

  function exportCsv() {
    downloadCsv(`khata-balances-${today()}.csv`, [
      ["Name", "Type", "Mobile", "Opening", "Total gave", "Total got", "Balance", "Status", "Last entry"],
      ...list.map((c) => [
        c.name, kindOf(c), c.phone, c.openingType === "payable" ? -c.openingBalance : c.openingBalance,
        c.gave, c.got, c.balance, c.balance > 0 ? "To get" : c.balance < 0 ? "To give" : "Settled", c.lastDate,
      ]),
    ]);
  }

  function handleAdd(data) {
    const id = addCustomer(uid, data);
    setAdding(false);
    navigate("/khata/" + id);
  }

  if (customers.loading || entries.loading || business.loading) {
    return <p className="py-20 text-center text-slate-500 dark:text-slate-400">Loading khata...</p>;
  }

  const error = customers.error || entries.error || business.error;

  // 👆 "You gave" / "You got": first choose who, then their page opens with the form ready
  function startEntry(type) {
    setPicking(picking === type ? null : type);
    if (filter === "due") setFilter("all");
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showDue() {
    setPicking(null);
    setFilter(filter === "due" ? "all" : "due");
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openForm() {
    setAdding(true);
    setPicking(null);
  }

  const rowQuery = picking ? "?entry=" + picking : filter === "due" ? "?entry=remind" : "";
  // the two boxes are sized by amount, but never so small that the number doesn't fit
  const sum = totals.receivable + totals.payable;
  const getShare = sum === 0 ? 50 : Math.min(60, Math.max(40, (totals.receivable / sum) * 100));

  return (
    <div className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-12">
      {/* 💰 Business dashboard */}
      <section>
        {error && (
          <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            Could not reach the cloud database ({error.code}). Check that Firestore is enabled and its rules are published.
          </p>
        )}

        <Link to="/cashbook" className="block">
          <p className="text-[15px] text-slate-500 dark:text-slate-400">Cash in hand</p>
          <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (todayStats.closing < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
            {formatMoney(todayStats.closing)}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Today: {num(todayStats.cashIn)} in, {num(todayStats.cashOut)} out, {num(todayStats.expenses)} expenses
          </p>
        </Link>

        <div className="mt-5 grid gap-1" style={{ gridTemplateColumns: `${getShare}fr ${100 - getShare}fr` }}>
          <button onClick={() => setFilter(filter === "lena" ? "all" : "lena")} aria-pressed={filter === "lena"} className="min-w-0 rounded-l-2xl rounded-r bg-indigo-600 px-4 py-3 text-left text-white transition hover:bg-indigo-700">
            <span className="block text-sm">You will get</span>
            <span className="block text-xl leading-tight font-bold tracking-tight tabular-nums">{formatMoney(totals.receivable)}</span>
          </button>
          <button onClick={() => setFilter(filter === "dena" ? "all" : "dena")} aria-pressed={filter === "dena"} className="min-w-0 rounded-l rounded-r-2xl bg-rose-600 px-4 py-3 text-left text-white transition hover:bg-rose-700">
            <span className="block text-sm">You will give</span>
            <span className="block text-xl leading-tight font-bold tracking-tight tabular-nums">{formatMoney(totals.payable)}</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          <Action icon="up" label="You gave" color="bg-indigo-600 text-white" on={picking === "gave"} onClick={() => startEntry("gave")} />
          <Action icon="down" label="You got" color="bg-amber-400 text-indigo-900" on={picking === "got"} onClick={() => startEntry("got")} />
          <Action icon="plus" label="Customer" on={adding} onClick={() => (adding ? setAdding(false) : openForm())} />
          <Action icon="send" label="Remind" on={filter === "due"} onClick={showDue} />
        </div>

        {/* ➕ Add customer / supplier */}
        {adding && (
          <div className={cardClass + " mt-5"}>
            <h2 className="mb-4 text-lg font-bold">Add customer or supplier</h2>
            <CustomerForm parties={customers.items} defaultKind={kind === "supplier" ? "supplier" : "customer"} onSubmit={handleAdd} onCancel={() => setAdding(false)} />
          </div>
        )}
      </section>

      {/* 📋 Customers and suppliers */}
      <section ref={listRef} className="mt-6 scroll-mt-4 lg:mt-0">
        <div className="flex items-center justify-between">
          <h2 className={headingClass}>Khata</h2>
          <div className="-mr-2.5 flex">
            <button onClick={exportCsv} disabled={list.length === 0} aria-label="Download CSV" title="Download CSV" className={iconButton + " disabled:opacity-40"}>
              <Icon name="download" />
            </button>
            <button onClick={toggleSearch} aria-expanded={searching} aria-label="Search and filter" title="Search and filter" className={iconButton}>
              <Icon name={searching ? "close" : "search"} />
            </button>
          </div>
        </div>

        {searching && (
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_11rem]">
            <input value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} placeholder="Search name or number" aria-label="Search name or number" autoFocus />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className={inputClass} aria-label="Show">
              <option value="all">All balances</option>
              <option value="lena">They owe me</option>
              <option value="dena">I owe them</option>
              <option value="settled">Settled</option>
              <option value="due">Payment due</option>
            </select>
          </div>
        )}

        <div className="mt-2 flex flex-wrap gap-2">
          {["all", "customer", "supplier"].map((k) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={pillClass(kind === k)}>
              {k === "all" ? "All" : PARTY[k].plural} ({k === "all" ? list.length : list.filter((c) => kindOf(c) === k).length})
            </button>
          ))}
        </div>

        {(picking || filter !== "all") && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-amber-100 py-1 pr-1 pl-4 text-sm font-medium text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
            <p>
              {picking === "gave" ? "Who did you give to?" : picking === "got" ? "Who did you get it from?" : FILTER_TEXT[filter]}
            </p>
            <button onClick={() => { setPicking(null); setFilter("all"); }} aria-label="Clear" className={iconButton + " text-lg hover:bg-amber-300/40"}>
              <Icon name="close" />
            </button>
          </div>
        )}

        {shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {list.length === 0
              ? "Your khata is empty. Tap Customer to add the first one."
              : filter === "due"
                ? "No payment dates set. Open a customer, tap Reminder and choose a due date."
                : "Nothing matches."}
          </p>
        ) : (
          <ul className="mt-2">
            {shown.map((c) => (
              <li key={c.docId}>
                <Link to={"/khata/" + c.docId + rowQuery} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-900">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">
                    {c.name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <RowNote party={c} />
                  </span>
                  <span className={"text-right " + (c.balance > 0 ? "text-emerald-600 dark:text-emerald-400" : c.balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
                    <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{num(Math.abs(c.balance))}</span>
                    <span className="block text-[13px]">{c.balance > 0 ? "to get" : c.balance < 0 ? "to give" : "settled"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const FILTER_TEXT = {
  due: "Customers with a payment date. Tap one to send a reminder.",
  lena: "Showing who owes you",
  dena: "Showing who you owe",
  settled: "Showing settled accounts",
};

// 4500 → "4,500" (the list has no room for "Rs" on every row)
const num = (n) => formatMoney(n).replace("Rs ", "");
// "2026-12-18" → "18 Dec"
const shortDate = (d) => formatDate(d).split(" ").slice(0, 2).join(" ");

const hasDue = (c) => kindOf(c) === "customer" && c.balance > 0 && Boolean(c.dueDate);

// Second line of a row: the payment date if there is one, otherwise phone / last entry
function RowNote({ party: c }) {
  if (hasDue(c)) {
    const t = today();
    const late = c.dueDate < t;
    return (
      <span className={"block truncate text-[13px] " + (late ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
        {late ? `Overdue since ${shortDate(c.dueDate)}` : c.dueDate === t ? "Due today" : `Due ${shortDate(c.dueDate)}`}
      </span>
    );
  }
  const parts = [kindOf(c) === "supplier" ? "Supplier" : c.phone || "No number"];
  if (c.lastDate) parts.push("last " + shortDate(c.lastDate));
  return <span className="block truncate text-[13px] text-slate-500 dark:text-slate-400">{parts.join(", ")}</span>;
}

function Action({ icon, label, color = "bg-indigo-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-200", on, onClick }) {
  return (
    <button onClick={onClick} aria-pressed={on} className="group flex flex-col items-center gap-2 text-[13px] font-semibold">
      <span className={"grid h-14 w-14 place-items-center rounded-[18px] text-xl transition group-active:scale-95 " + color + (on ? " ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-950" : "")}>
        <Icon name={icon} />
      </span>
      {label}
    </button>
  );
}

export default KhataPage;
