import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AttachmentButton } from "../components/Attachment";
import BusinessRow, { RemoveButton } from "../components/BusinessRow";
import BusinessSheet from "../components/BusinessSheet";
import CloudError from "../components/CloudError";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import StepPicker from "../components/StepPicker";
import { useAuth } from "../context/AuthContext";
import { useShowItem } from "../hooks/useShowItem";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, addRecurring, continueRecurring, restoreBusinessEntry, reverseBusinessEntry, saveAttachment, stopRecurring, undoBusinessEntry } from "../data/khata";
import { EXPENSE_CATEGORIES, monthRange } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today } from "../utils/helpers";
import { amountClass, cardClass, headingClass, outButton, secondaryButton } from "../constants/styles";
import { ask } from "../utils/ask";
import { showDone } from "../utils/notice";
import { t } from "../i18n";

// 🧾 Shop costs: money spent for the business, kept apart from personal expenses
function BusinessExpensesPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const [params] = useSearchParams(); // ?month=2026-12&show=<id> comes from a notification or the cashbook
  const business = useUserCollection(uid, "business");
  useShowItem(!business.loading);
  const recurring = useUserCollection(uid, "recurring");
  const activeRecurring = recurring.items.filter((r) => r.active).sort((a, b) => a.day - b.day);

  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null); // the row that is open
  const [month, setMonth] = useState(() => (/^\d{4}-\d{2}$/.test(params.get("month")) ? params.get("month") : today().slice(0, 7)));

  const expenses = useMemo(() => business.items.filter((b) => b.kind === "expense"), [business.items]);

  // The ones used most come first, the user's own names too
  const categories = useMemo(() => {
    const used = {};
    expenses.forEach((e) => (used[e.category] = (used[e.category] || 0) + 1));
    return [...new Set([...EXPENSE_CATEGORIES, ...Object.keys(used)])].sort((a, b) => (used[b] || 0) - (used[a] || 0));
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

  function handleAdd({ receipt, repeat, ...data }) {
    setAdding(false);
    navigator.vibrate?.(30);
    if (repeat) {
      // the monthly entries (including this month's) are created automatically by BackgroundJobs
      const { date, ...rest } = data;
      addRecurring(uid, { ...rest, day: Math.min(28, Number(date.slice(8, 10))), startMonth: date.slice(0, 7) });
      showDone(t("Saved. It is written every month by itself."));
      return;
    }
    const attachmentId = receipt ? saveAttachment(uid, receipt) : "";
    const id = addBusinessEntry(uid, { kind: "expense", ...data, attachmentId });
    setMonth(data.date.slice(0, 7)); // so the new one is in sight
    showDone(t("Expense saved") + " · " + formatMoney(data.amount), [{ label: t("Undo"), onClick: () => undoBusinessEntry(uid, id, attachmentId) }]);
  }

  async function handleRemove(e) {
    if (!(await ask({ text: t("Remove this entry of {0}?", formatMoney(e.amount)), detail: [e.note || t(e.category), t("It stays in the list with a line through it, but does not count.")].join(". "), yes: t("Remove") }))) return;
    reverseBusinessEntry(uid, e.docId);
    showDone(t("Entry removed"), [{ label: t("Undo"), onClick: () => restoreBusinessEntry(uid, e.docId) }]);
  }

  function handleRestore(e) {
    restoreBusinessEntry(uid, e.docId);
    showDone(t("The entry counts again"));
  }

  async function handleStop(r) {
    if (!(await ask({ text: t('Stop the monthly "{0}" expense? Past entries stay.', r.note || t(r.category)), yes: t("Stop") }))) return;
    stopRecurring(uid, r.docId);
    showDone(t("Monthly expense stopped"), [{ label: t("Undo"), onClick: () => continueRecurring(uid, r.docId) }]);
  }

  function exportCsv() {
    downloadCsv(`business-expenses-${month}.csv`, [
      ["Date", "Category", "Description", "Method", "Amount", "Status"],
      ...shown.map((e) => [e.date, e.category, e.note, e.method, e.amount, e.reversed ? "Reversed" : ""]),
    ]);
    showDone(t("File downloaded"));
  }

  if (business.loading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <CloudError error={business.error || recurring.error} />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">{t("Shop costs")}</h1>
        {shown.length > 0 && <button onClick={exportCsv} className={secondaryButton}><Icon name="download" /> {t("Excel file")}</button>}
      </div>

      <StepPicker unit="month" value={month} onChange={setMonth} />

      <section className={cardClass}>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t("Spent in {0}", formatMonth(month))}</p>
        <p className={amountClass}>{formatMoney(total)}</p>
        {byCategory.length > 1 && (
          <details className="mt-2">
            <summary className="min-h-9 cursor-pointer content-center text-sm font-semibold text-indigo-600 dark:text-indigo-300">{t("Where it went")}</summary>
            <ul className="mt-1 space-y-2">
              {byCategory.map(([cat, amt]) => (
                <li key={cat} className="text-sm">
                  <span className="flex justify-between gap-3"><span className="min-w-0 truncate">{t(cat)}</span><b className="tabular-nums">{formatMoney(amt)}</b></span>
                  <span className="mt-1 block h-1.5 rounded-full bg-slate-100 dark:bg-slate-800"><span className="block h-1.5 rounded-full bg-amber-400" style={{ width: (amt / total) * 100 + "%" }} /></span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <button onClick={() => setAdding(true)} className={outButton + " w-full"}><Icon name="plus" /> {t("Write a shop cost")}</button>

      <section>
        <h2 className={headingClass}>{t("Entries")} ({shown.length})</h2>
        <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">{t("What you pay in cash also shows in the Cashbook.")}</p>
        {shown.length === 0 ? (
          <p className={cardClass + " text-center text-slate-600 dark:text-slate-300"}>{t("Nothing in this month yet. Write rent, bills, salaries and other costs of the shop here.")}</p>
        ) : (
          <ul className={cardClass + " divide-y divide-slate-200 px-1.5 py-1 dark:divide-slate-800"}>
            {shown.map((e) => (
              <BusinessRow
                key={e.docId}
                id={e.docId}
                dir="out"
                icon={e.recurringId ? "repeat" : "receipt"}
                title={e.note || t(e.category)}
                details={[formatDate(e.date), e.note && t(e.category), e.recurringId && t("monthly"), t(e.method)]}
                amount={e.amount}
                removed={e.reversed}
                open={openId === e.docId}
                onToggle={() => setOpenId(openId === e.docId ? null : e.docId)}
              >
                {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} label={t("Photo")} />}
                <RemoveButton removed={e.reversed} onRemove={() => handleRemove(e)} onRestore={() => handleRestore(e)} />
              </BusinessRow>
            ))}
          </ul>
        )}
      </section>

      {activeRecurring.length > 0 && (
        <section>
          <h2 className={headingClass + " mb-2"}>{t("Every month by itself")}</h2>
          <ul className={cardClass + " divide-y divide-slate-200 px-3 py-1 dark:divide-slate-800"}>
            {activeRecurring.map((r) => (
              <li key={r.docId} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.note || t(r.category)}</span>
                  <span className="block text-[13px] text-slate-500 dark:text-slate-400">{formatMoney(r.amount)} · {t("day {0}", r.day)}</span>
                </span>
                <button onClick={() => handleStop(r)} className="min-h-11 shrink-0 rounded-xl bg-rose-50 px-3 text-sm font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{t("Stop")}</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding && <BusinessSheet kind="expense" categories={categories} onSave={handleAdd} onClose={() => setAdding(false)} />}
    </div>
  );
}

export default BusinessExpensesPage;
