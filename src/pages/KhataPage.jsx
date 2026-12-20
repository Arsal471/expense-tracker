import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addCustomer } from "../data/khata";
import { getCustomerBalances, getKhataTotals } from "../utils/khata";
import { formatMoney, formatDate } from "../utils/helpers";
import { cardClass, inputClass, primaryButton } from "../constants/styles";

// 📒 Digital Khata: all customers with their balances
function KhataPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useUserCollection(uid, "khata");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | lena | dena | settled
  const [adding, setAdding] = useState(false);

  const list = useMemo(
    () => getCustomerBalances(customers.items, entries.items),
    [customers.items, entries.items],
  );
  const totals = useMemo(() => getKhataTotals(list), [list]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone || "").replace(/\D/g, "").includes(q.replace(/\D/g, "") || "~"))
      .filter(
        (c) =>
          filter === "all" ||
          (filter === "lena" && c.balance > 0) ||
          (filter === "dena" && c.balance < 0) ||
          (filter === "settled" && c.balance === 0),
      )
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name));
  }, [list, search, filter]);

  function handleAdd(data) {
    const id = addCustomer(uid, data);
    setAdding(false);
    navigate("/khata/" + id);
  }

  if (customers.loading || entries.loading) {
    return <p className="py-20 text-center text-slate-500">⏳ Loading khata...</p>;
  }

  const error = customers.error || entries.error;

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          ⚠️ Could not reach the cloud database ({error.code}). Check that Firestore is enabled and its rules are published.
        </p>
      )}

      {/* 💰 Totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">You will get (Lena)</p>
          <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatMoney(totals.receivable)}</p>
        </div>
        <div className="rounded-2xl bg-rose-50 p-4 dark:bg-rose-500/10">
          <p className="text-xs font-medium text-rose-700 dark:text-rose-300">You will give (Dena)</p>
          <p className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{formatMoney(totals.payable)}</p>
        </div>
        <div className="col-span-2 rounded-2xl bg-indigo-50 p-4 sm:col-span-1 dark:bg-indigo-500/10">
          <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">Customers</p>
          <p className="text-xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
            {list.length} <span className="text-sm font-medium">· {list.filter((c) => c.balance > 0).length} pending</span>
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* ➕ Add customer */}
        <section className={cardClass + " h-fit"}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">👤 New Customer</h2>
          {adding ? (
            <CustomerForm onSubmit={handleAdd} onCancel={() => setAdding(false)} />
          ) : (
            <button onClick={() => setAdding(true)} className={primaryButton + " w-full"}>➕ Add Customer</button>
          )}
        </section>

        {/* 📋 Customer list */}
        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">📒 Customers</h2>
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
              {list.length === 0 ? "No customers yet. Add your first customer to start the khata." : "No customer matches."}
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

export default KhataPage;
