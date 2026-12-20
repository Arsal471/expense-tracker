import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, reverseBusinessEntry, saveAttachment } from "../data/khata";
import { AttachmentPicker, AttachmentButton } from "../components/Attachment";
import { EXPENSE_CATEGORIES, monthRange } from "../utils/business";
import { PAYMENT_METHODS } from "../utils/khata";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today } from "../utils/helpers";
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";

// 🧾 Business expenses (kept separate from personal expenses)
function BusinessExpensesPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const business = useUserCollection(uid, "business");

  const blank = { category: "Rent", custom: "", amount: "", date: today(), method: "Cash", note: "", receipt: "" };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));

  const expenses = useMemo(() => business.items.filter((b) => b.kind === "expense"), [business.items]);

  // custom categories used before show up in the dropdown too
  const categories = useMemo(() => {
    const used = expenses.map((e) => e.category).filter((c) => !EXPENSE_CATEGORIES.includes(c));
    return [...EXPENSE_CATEGORIES, ...new Set(used)];
  }, [expenses]);

  const [from, to] = monthRange(month);
  const shown = useMemo(
    () =>
      expenses
        .filter((e) => e.date >= from && e.date <= to)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [expenses, from, to],
  );
  const active = shown.filter((e) => !e.reversed);
  const total = active.reduce((s, e) => s + e.amount, 0);
  const byCategory = Object.entries(
    active.reduce((m, e) => ({ ...m, [e.category]: (m[e.category] || 0) + e.amount }), {}),
  ).sort((a, b) => b[1] - a[1]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError("Enter an amount greater than 0");
    if (!form.date) return setError("Please pick a date");
    const category = form.category === "__new" ? form.custom.trim() : form.category;
    if (!category) return setError("Type a category name");
    if (category.length > 25) return setError("Category must be 25 characters or less");
    setError("");
    addBusinessEntry(uid, {
      kind: "expense", category, amount, date: form.date, method: form.method, note: form.note.trim(),
      attachmentId: form.receipt ? saveAttachment(uid, form.receipt) : "",
    });
    navigator.vibrate?.(30);
    setForm({ ...blank, category: form.category === "__new" ? category : form.category, method: form.method });
  }

  function handleReverse(e) {
    if (confirm(`Reverse this ${formatMoney(e.amount)} expense? It stays in history but no longer counts.`)) {
      reverseBusinessEntry(uid, e.docId);
    }
  }

  function exportCsv() {
    downloadCsv(`business-expenses-${month}.csv`, [
      ["Date", "Category", "Description", "Method", "Amount", "Status"],
      ...shown.map((e) => [e.date, e.category, e.note, e.method, e.amount, e.reversed ? "Reversed" : ""]),
    ]);
  }

  if (business.loading) return <p className="py-20 text-center text-slate-500">⏳ Loading...</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <section className={cardClass + " h-fit"}>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">➕ Business Expense</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={labelClass}>Category</label>
            <select name="category" value={form.category} onChange={handleChange} className={inputClass}>
              {categories.map((c) => <option key={c}>{c}</option>)}
              <option value="__new">➕ New category...</option>
            </select>
          </div>
          {form.category === "__new" && (
            <input name="custom" value={form.custom} onChange={handleChange} className={inputClass} placeholder="Category name" autoFocus />
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Amount (Rs)</label>
              <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Date</label>
              <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Paid by</label>
            <select name="method" value={form.method} onChange={handleChange} className={inputClass}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Description (optional)</label>
            <input name="note" value={form.note} onChange={handleChange} className={inputClass} placeholder="e.g. December rent" />
          </div>
          <AttachmentPicker value={form.receipt} onChange={(receipt) => setForm({ ...form, receipt })} />
          {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          <button type="submit" className={primaryButton + " w-full"}>Add Expense</button>
          <p className="text-xs text-slate-500 dark:text-slate-400">Cash expenses also show in the Cashbook.</p>
        </form>
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">🧾 {formatMonth(month)}</h2>
          <div className="flex gap-2">
            <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass + " w-auto py-1.5"} />
            <button onClick={exportCsv} disabled={shown.length === 0} className={secondaryButton + " px-3 py-1.5 text-xs disabled:opacity-50"}>⬇️ CSV</button>
          </div>
        </div>

        <div className="mb-4 rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Total this month</p>
          <p className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">{formatMoney(total)}</p>
        </div>

        {byCategory.length > 0 && (
          <div className="mb-4 space-y-1.5">
            {byCategory.map(([cat, amt]) => (
              <div key={cat}>
                <div className="flex justify-between text-xs">
                  <span>{cat}</span>
                  <span className="tabular-nums text-slate-500">{formatMoney(amt)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-1.5 rounded-full bg-amber-500" style={{ width: (amt / total) * 100 + "%" }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No business expenses this month.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {shown.map((e) => (
              <li key={e.docId} className={"flex items-center justify-between gap-3 py-3 " + (e.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"text-sm font-medium " + (e.reversed ? "line-through" : "")}>{e.note || e.category}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(e.date)} · {e.category} · {e.method}{e.reversed && " · reversed"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap font-semibold tabular-nums text-rose-600 dark:text-rose-400">−{formatMoney(e.amount)}</span>
                  {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} />}
                  {!e.reversed && (
                    <button onClick={() => handleReverse(e)} title="Reverse (undo) this entry" className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">↩️</button>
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

export default BusinessExpensesPage;
