import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addCustomer } from "../data/khata";
import { getCustomerBalances, getKhataTotals, kindOf, PARTY } from "../utils/khata";
import { getCashFlows, cashSummary, sumExpenses } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, today, daysFromToday } from "../utils/helpers";
import { cardClass, inputClass, primaryButton, secondaryButton } from "../constants/styles";

// 📒 Digital Khata: all customers with their balances
function KhataPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useUserCollection(uid, "khata");
  const business = useUserCollection(uid, "business");
  const [kind, setKind] = useState("customer"); // which list is shown

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | lena | dena | settled
  const [adding, setAdding] = useState(false);

  const list = useMemo(
    () => getCustomerBalances(customers.items, entries.items),
    [customers.items, entries.items],
  );
  const totals = useMemo(() => getKhataTotals(list), [list]);

  // 🔔 Customers with money pending and a due date: overdue, today, or within 7 days
  const dueSoon = useMemo(() => {
    const t = today();
    const week = daysFromToday(7);
    return list
      .filter((c) => kindOf(c) === "customer" && c.balance > 0 && c.dueDate && c.dueDate <= week)
      .map((c) => ({ ...c, status: c.dueDate < t ? "overdue" : c.dueDate === t ? "today" : "soon" }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [list]);

  // 💵 Today's cash and expenses (see utils/business.js)
  const todayStats = useMemo(() => {
    const t = today();
    const flows = getCashFlows(business.items, entries.items, customers.items);
    return { ...cashSummary(flows, t, t), expenses: sumExpenses(business.items, t, t) };
  }, [business.items, entries.items, customers.items]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list
      .filter((c) => kindOf(c) === kind)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone || "").replace(/\D/g, "").includes(q.replace(/\D/g, "") || "~"))
      .filter(
        (c) =>
          filter === "all" ||
          (filter === "lena" && c.balance > 0) ||
          (filter === "dena" && c.balance < 0) ||
          (filter === "settled" && c.balance === 0),
      )
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name));
  }, [list, search, filter, kind]);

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
    return <p className="py-20 text-center text-slate-500">⏳ Loading khata...</p>;
  }

  const error = customers.error || entries.error || business.error;

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          ⚠️ Could not reach the cloud database ({error.code}). Check that Firestore is enabled and its rules are published.
        </p>
      )}

      {/* 💰 Business dashboard */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="You will get (Lena)" value={totals.receivable} color="emerald" />
        <Stat label="You will give (Dena)" value={totals.payable} color="rose" />
        <Stat label="Cash in hand" value={todayStats.closing} color="indigo" to="/cashbook" />
        <Stat label="Today cash in" value={todayStats.cashIn} color="emerald" to="/cashbook" />
        <Stat label="Today cash out" value={todayStats.cashOut} color="rose" to="/cashbook" />
        <Stat label="Today expenses" value={todayStats.expenses} color="amber" to="/business-expenses" />
      </div>

      {dueSoon.length > 0 && (
        <section className={cardClass}>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">🔔 Payment reminders</h2>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {dueSoon.map((c) => (
              <li key={c.docId}>
                <Link to={"/khata/" + c.docId} className="flex items-center justify-between gap-3 py-2 text-sm hover:opacity-80">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className={"rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase " + { overdue: "bg-rose-100 text-rose-700", today: "bg-amber-100 text-amber-700", soon: "bg-slate-100 text-slate-600" }[c.status]}>
                      {c.status === "overdue" ? "Overdue" : c.status === "today" ? "Today" : formatDate(c.dueDate)}
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatMoney(c.balance)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* ➕ Add customer */}
        <section className={cardClass + " h-fit"}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">➕ New Party</h2>
          {adding ? (
            <CustomerForm defaultKind={kind} onSubmit={handleAdd} onCancel={() => setAdding(false)} />
          ) : (
            <button onClick={() => setAdding(true)} className={primaryButton + " w-full"}>
              ➕ Add {kind === "supplier" ? "Supplier" : "Customer"}
            </button>
          )}
        </section>

        {/* 📋 Customer list */}
        <section className={cardClass}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {["customer", "supplier"].map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={"rounded-md px-3 py-1.5 text-xs font-semibold " + (kind === k ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300" : "text-slate-500")}
                >
                  {k === "customer" ? "👤" : "🚚"} {PARTY[k].plural} ({list.filter((c) => kindOf(c) === k).length})
                </button>
              ))}
            </div>
            <button onClick={exportCsv} disabled={list.length === 0} className={secondaryButton + " px-3 py-1.5 text-xs disabled:opacity-50"}>
              ⬇️ CSV
            </button>
          </div>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <input value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} placeholder="🔍 Search name or number" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className={inputClass + " sm:w-44"}>
              <option value="all">All</option>
              <option value="lena">They owe me</option>
              <option value="dena">I owe them</option>
              <option value="settled">Settled</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {list.filter((c) => kindOf(c) === kind).length === 0
                ? `No ${PARTY[kind].plural.toLowerCase()} yet. Add one to start the khata.`
                : "Nothing matches."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {shown.map((c) => (
                <li key={c.docId}>
                  <Link to={"/khata/" + c.docId} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-bold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        {c.name[0]}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {c.phone || "No number"}{c.lastDate ? ` · last ${formatDate(c.lastDate)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={"whitespace-nowrap font-bold tabular-nums " + (c.balance > 0 ? "text-emerald-600 dark:text-emerald-400" : c.balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400")}>
                        {formatMoney(Math.abs(c.balance))}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {c.balance > 0 ? "will get" : c.balance < 0 ? "will give" : "settled"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

const COLORS = {
  emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  rose: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  indigo: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
};

function Stat({ label, value, color, to }) {
  const body = (
    <>
      <p className="text-xs font-medium">{label}</p>
      <p className="text-lg font-bold tabular-nums sm:text-xl">{formatMoney(value)}</p>
    </>
  );
  const cls = "block rounded-2xl p-4 " + COLORS[color];
  return to ? <Link to={to} className={cls + " transition hover:opacity-80"}>{body}</Link> : <div className={cls}>{body}</div>;
}

export default KhataPage;
