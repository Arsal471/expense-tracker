import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, reverseBusinessEntry } from "../data/khata";
import { getCashFlows, cashSummary, monthRange, CASH_IN_CATEGORIES, CASH_OUT_CATEGORIES } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today, startOfWeek } from "../utils/helpers";
import { cardClass, inputClass, labelClass, secondaryButton } from "../constants/styles";

const SOURCE_TAG = { cashbook: "", expense: "Expense", khata: "Khata" };

// 💵 Cashbook: Closing = Opening + Cash In − Cash Out
function CashbookPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const business = useUserCollection(uid, "business");
  const khata = useUserCollection(uid, "khata");
  const parties = useUserCollection(uid, "customers");

  const [period, setPeriod] = useState("day"); // day | week | month
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));
  const [mode, setMode] = useState(null); // null | "in" | "out"
  const [form, setForm] = useState({ amount: "", category: "", date: today(), note: "" });
  const [error, setError] = useState("");

  const flows = useMemo(
    () => getCashFlows(business.items, khata.items, parties.items),
    [business.items, khata.items, parties.items],
  );

  const [from, to, title] =
    period === "day"
      ? [day, day, formatDate(day)]
      : period === "week"
        ? [startOfWeek(), today(), "This week"]
        : [...monthRange(month), formatMonth(month)];

  const summary = cashSummary(flows, from, to);
  const shown = flows.filter((f) => f.date >= from && f.date <= to).reverse();

  function openForm(dir) {
    setMode(dir);
    setError("");
    setForm({ amount: "", category: dir === "in" ? CASH_IN_CATEGORIES[0] : CASH_OUT_CATEGORIES[0], date: today(), note: "" });
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSave(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError("Enter an amount greater than 0");
    if (!form.date) return setError("Please pick a date");
    addBusinessEntry(uid, { kind: mode, amount, category: form.category, date: form.date, method: "Cash", note: form.note.trim() });
    navigator.vibrate?.(30);
    setMode(null);
  }

  function handleReverse(f) {
    if (confirm(`Reverse this ${formatMoney(f.amount)} entry? It stays in history but no longer counts.`)) {
      reverseBusinessEntry(uid, f.docId);
    }
  }

  function exportCsv() {
    downloadCsv(`cashbook-${from}-to-${to}.csv`, [
      ["Opening cash", summary.opening],
      [],
      ["Date", "Type", "Category", "Description", "Source", "Cash In", "Cash Out", "Status"],
      ...[...shown].reverse().map((f) => [
        f.date, f.dir === "in" ? "Cash In" : "Cash Out", f.category, f.label, f.source,
        f.dir === "in" ? f.amount : "", f.dir === "out" ? f.amount : "", f.reversed ? "Reversed" : "",
      ]),
      [],
      ["Total cash in", summary.cashIn],
      ["Total cash out", summary.cashOut],
      ["Closing cash", summary.closing],
    ]);
  }

  if (business.loading || khata.loading || parties.loading) {
    return <p className="py-20 text-center text-slate-500">⏳ Loading...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Period picker */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {["day", "week", "month"].map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={"rounded-md px-3 py-1.5 text-xs font-semibold capitalize " + (period === p ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300" : "text-slate-500")}>
              {p === "day" ? "Daily" : p === "week" ? "Weekly" : "Monthly"}
            </button>
          ))}
        </div>
        {period === "day" && (
          <input type="date" value={day} max={today()} onChange={(e) => e.target.value && setDay(e.target.value)} className={inputClass + " w-auto py-1.5"} />
        )}
        {period === "month" && (
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass + " w-auto py-1.5"} />
        )}
        <button onClick={exportCsv} className={secondaryButton + " ml-auto px-3 py-1.5 text-xs"}>⬇️ CSV</button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Box label="Opening cash" value={summary.opening} cls="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" />
        <Box label="Cash in" value={summary.cashIn} cls="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" />
        <Box label="Cash out" value={summary.cashOut} cls="bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" />
        <Box label="Closing cash" value={summary.closing} cls="bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => openForm("in")} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">⬇️ Cash In</button>
        <button onClick={() => openForm("out")} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">⬆️ Cash Out</button>
      </div>

      {mode && (
        <section className={cardClass}>
          <h3 className={"mb-3 font-semibold " + (mode === "in" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
            {mode === "in" ? "Cash In" : "Cash Out"}
          </h3>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Amount (Rs)</label>
                <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} autoFocus />
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select name="category" value={form.category} onChange={handleChange} className={inputClass}>
                {(mode === "in" ? CASH_IN_CATEGORIES : CASH_OUT_CATEGORIES).map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Description (optional)</label>
              <input name="note" value={form.note} onChange={handleChange} className={inputClass} />
            </div>
            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className={"flex-1 rounded-lg px-4 py-2 text-sm font-semibold text-white " + (mode === "in" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700")}>Save</button>
              <button type="button" onClick={() => setMode(null)} className={secondaryButton}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className={cardClass}>
        <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">💵 {title}</h3>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Includes cash expenses and cash payments from the khata automatically.
        </p>
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No cash entries in this period.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {shown.map((f) => (
              <li key={f.key} className={"flex items-center justify-between gap-3 py-3 " + (f.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"text-sm font-medium " + (f.reversed ? "line-through" : "")}>
                    {f.label}
                    {SOURCE_TAG[f.source] && (
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:bg-slate-800">{SOURCE_TAG[f.source]}</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(f.date)} · {f.category}{f.reversed && " · reversed"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={"whitespace-nowrap font-semibold tabular-nums " + (f.dir === "in" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                    {f.dir === "in" ? "+" : "−"}{formatMoney(f.amount)}
                  </span>
                  {f.source === "cashbook" && !f.reversed ? (
                    <button onClick={() => handleReverse(f)} title="Reverse (undo) this entry" className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">↩️</button>
                  ) : (
                    <span className="w-7" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Box({ label, value, cls }) {
  return (
    <div className={"rounded-2xl p-4 " + cls}>
      <p className="text-xs font-medium">{label}</p>
      <p className="text-lg font-bold tabular-nums">{formatMoney(value)}</p>
    </div>
  );
}

export default CashbookPage;
