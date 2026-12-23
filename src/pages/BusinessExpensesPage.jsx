import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useShowItem } from "../hooks/useShowItem";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, reverseBusinessEntry, saveAttachment, addRecurring, stopRecurring } from "../data/khata";
import { AttachmentPicker, AttachmentButton } from "../components/Attachment";
import { EXPENSE_CATEGORIES, monthRange } from "../utils/business";
import { PAYMENT_METHODS } from "../utils/khata";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today } from "../utils/helpers";
import { cardClass, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "../components/Icon";
import { currencyMark } from "../utils/currency";
import { ask } from "../utils/ask";
import { t } from "../i18n";
import Loading from "../components/Loading";
import { showDone } from "../utils/notice";

// 🧾 Business expenses (kept separate from personal expenses)
function BusinessExpensesPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const [params] = useSearchParams(); // ?month=2026-12&show=<id> comes from a notification
  const business = useUserCollection(uid, "business");
  useShowItem(!business.loading);
  const recurring = useUserCollection(uid, "recurring");
  const activeRecurring = recurring.items.filter((r) => r.active).sort((a, b) => a.day - b.day);

  const blank = { category: "Rent", custom: "", amount: "", date: today(), method: "Cash", note: "", receipt: "", repeat: false };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(() => (/^\d{4}-\d{2}$/.test(params.get("month")) ? params.get("month") : today().slice(0, 7)));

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
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError(t("Enter an amount greater than 0"));
    if (!form.date) return setError(t("Please pick a date"));
    const category = form.category === "__new" ? form.custom.trim() : form.category;
    if (!category) return setError(t("Type a category name"));
    if (category.length > 25) return setError(t("Category must be 25 characters or less"));
    setError("");
    if (form.repeat) {
      // the monthly entries (including this month's) are created automatically by BackgroundJobs
      addRecurring(uid, {
        category, amount, method: form.method, note: form.note.trim(),
        day: Math.min(28, Number(form.date.slice(8, 10))),
        startMonth: form.date.slice(0, 7),
      });
      setForm({ ...blank, method: form.method });
      showDone(t("Monthly expense added"));
      return;
    }
    addBusinessEntry(uid, {
      kind: "expense", category, amount, date: form.date, method: form.method, note: form.note.trim(),
      attachmentId: form.receipt ? saveAttachment(uid, form.receipt) : "",
    });
    navigator.vibrate?.(30);
    setForm({ ...blank, category: form.category === "__new" ? category : form.category, method: form.method });
    showDone(t("Expense added"));
  }

  async function handleReverse(e) {
    if (await ask({ text: t("Reverse this {0} expense? It stays in history but no longer counts.", formatMoney(e.amount)), detail: e.note || t(e.category), yes: t("Reverse") })) {
      reverseBusinessEntry(uid, e.docId);
      showDone(t("Entry reversed"));
    }
  }

  async function handleStop(r) {
    if (await ask({ text: t('Stop the monthly "{0}" expense? Past entries stay.', r.note || t(r.category)), yes: t("Stop") })) {
      stopRecurring(uid, r.docId);
      showDone(t("Monthly expense stopped"));
    }
  }

  function exportCsv() {
    downloadCsv(`business-expenses-${month}.csv`, [
      ["Date", "Category", "Description", "Method", "Amount", "Status"],
      ...shown.map((e) => [e.date, e.category, e.note, e.method, e.amount, e.reversed ? "Reversed" : ""]),
    ]);
  }

  if (business.loading) return <Loading />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <section className={cardClass + " h-fit"}>
        <h2 className="mb-4 text-lg font-bold tracking-tight">{t("Business expense")}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={labelClass}>{t("Category")}</label>
            <select name="category" value={form.category} onChange={handleChange} className={inputClass}>
              {categories.map((c) => <option key={c} value={c}>{t(c)}</option>)}
              <option value="__new">{t("New category...")}</option>
            </select>
          </div>
          {form.category === "__new" && (
            <input name="custom" value={form.custom} onChange={handleChange} className={inputClass} placeholder={t("Category name")} autoFocus />
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>{t("Amount ({0})", currencyMark())}</label>
              <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>{t("Date")}</label>
              <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>{t("Paid by")}</label>
            <select name="method" value={form.method} onChange={handleChange} className={inputClass}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>{t("Description (optional)")}</label>
            <input name="note" value={form.note} onChange={handleChange} className={inputClass} placeholder={t("e.g. December rent")} />
          </div>
          {!form.repeat && <AttachmentPicker value={form.receipt} onChange={(receipt) => setForm({ ...form, receipt })} />}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.checked })} className="h-4 w-4 accent-indigo-600" />
            {t("Repeat every month (e.g. rent, salaries)")}
          </label>
          {form.repeat && (
            <p className="-mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t("Added automatically on day {0} of every month, starting {1}.", Math.min(28, Number(form.date.slice(8, 10)) || 1), formatMonth(form.date.slice(0, 7)))}
            </p>
          )}
          {error && <p className="text-sm text-rose-600 dark:text-rose-400">{t(error)}</p>}
          <button type="submit" className={primaryButton + " w-full"}>{form.repeat ? t("Add Monthly Expense") : t("Add Expense")}</button>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("Cash expenses also show in the Cashbook.")}</p>
        </form>

        {activeRecurring.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className={labelClass}>{t("Monthly expenses")}</p>
            <ul className="space-y-2">
              {activeRecurring.map((r) => (
                <li key={r.docId} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    {r.note || t(r.category)} <span className="text-xs text-slate-500 dark:text-slate-400">· {t("day {0}", r.day)} · {formatMoney(r.amount)}</span>
                  </span>
                  <button
                    onClick={() => handleStop(r)}
                    className="shrink-0 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {t("Stop")}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight">{formatMonth(month)}</h2>
          <div className="flex gap-2">
            <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass + " max-w-44"} />
            <button onClick={exportCsv} disabled={shown.length === 0} className={secondaryButton + " shrink-0 px-3 py-1.5 text-xs disabled:opacity-50"}><Icon name="download" /> CSV</button>
          </div>
        </div>

        <div className="mb-5">
          <p className="text-[15px] text-slate-500 dark:text-slate-400">{t("Total this month")}</p>
          <p className="text-4xl leading-tight font-extrabold tracking-tighter tabular-nums">{formatMoney(total)}</p>
        </div>

        {byCategory.length > 0 && (
          <div className="mb-4 space-y-1.5">
            {byCategory.map(([cat, amt]) => (
              <div key={cat}>
                <div className="flex justify-between text-xs">
                  <span>{t(cat)}</span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">{formatMoney(amt)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-1.5 rounded-full bg-amber-400" style={{ width: (amt / total) * 100 + "%" }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{t("No business expenses this month.")}</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {shown.map((e) => (
              <li key={e.docId} id={"item-" + e.docId} className={"flex items-center justify-between gap-3 py-3 " + (e.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"text-sm font-medium " + (e.reversed ? "line-through" : "")}>{e.note || t(e.category)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[formatDate(e.date), t(e.category), t(e.method), e.recurringId && t("monthly"), e.reversed && t("reversed")].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="whitespace-nowrap font-semibold tabular-nums text-rose-600 dark:text-rose-400">−{formatMoney(e.amount)}</span>
                  {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} />}
                  {!e.reversed && (
                    <button onClick={() => handleReverse(e)} title={t("Reverse (undo) this entry")} className="grid h-11 w-11 place-items-center rounded-full text-base text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="undo" /></button>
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
