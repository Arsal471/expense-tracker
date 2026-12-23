import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, reverseBusinessEntry } from "../data/khata";
import { getCashFlows, cashSummary, monthRange, CASH_IN_CATEGORIES, CASH_OUT_CATEGORIES } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today, startOfWeek } from "../utils/helpers";
import { cardClass, getTint, inButton, inputClass, labelClass, outButton, oweTint, pillClass, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "../components/Icon";
import { currencyMark } from "../utils/currency";
import { ask } from "../utils/ask";
import { t, tAuto } from "../i18n";
import Loading from "../components/Loading";
import { showDone } from "../utils/notice";

const SOURCE_TAG = { cashbook: "", expense: t("Expense"), khata: t("Khata") };

// 💵 Cashbook: Closing = Opening + Cash In − Cash Out
function CashbookPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const business = useUserCollection(uid, "business");
  const khata = useKhata();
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
        ? [startOfWeek(), today(), t("This week")]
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
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError(t("Enter an amount greater than 0"));
    if (!form.date) return setError(t("Please pick a date"));
    addBusinessEntry(uid, { kind: mode, amount, category: form.category, date: form.date, method: "Cash", note: form.note.trim() });
    navigator.vibrate?.(30);
    setMode(null);
    showDone(t("Entry added"));
  }

  async function handleReverse(f) {
    if (await ask({ text: t("Reverse this {0} entry? It stays in history but no longer counts.", formatMoney(f.amount)), detail: f.note || t(f.category), yes: t("Reverse") })) {
      reverseBusinessEntry(uid, f.docId);
      showDone(t("Entry reversed"));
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
    return <Loading />;
  }

  return (
    <div className="space-y-6">
      {/* Period picker */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2">
          {["day", "week", "month"].map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={pillClass(period === p)}>
              {p === "day" ? t("Daily") : p === "week" ? t("Weekly") : t("Monthly")}
            </button>
          ))}
        </div>
        {period === "day" && (
          <input type="date" value={day} max={today()} onChange={(e) => e.target.value && setDay(e.target.value)} className={inputClass + " max-w-44"} />
        )}
        {period === "month" && (
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass + " max-w-44"} />
        )}
        <button onClick={exportCsv} className={secondaryButton + " ms-auto px-3 py-1.5 text-xs"}><Icon name="download" /> CSV</button>
      </div>

      {/* Summary */}
      <div>
        <p className="text-[15px] text-slate-500 dark:text-slate-400">{t("Closing cash")}</p>
        <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (summary.closing < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
          {formatMoney(summary.closing)}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t("Opening cash {0}", formatMoney(summary.opening))}</p>
        <div className="mt-4 grid grid-cols-2 gap-1">
          <Box label={t("Cash in")} value={summary.cashIn} cls={"rounded-s-2xl rounded-e " + getTint} />
          <Box label={t("Cash out")} value={summary.cashOut} cls={"rounded-s rounded-e-2xl " + oweTint} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => openForm("in")} className={inButton}><Icon name="down" /> {t("Cash In")}</button>
        <button onClick={() => openForm("out")} className={outButton}><Icon name="up" /> {t("Cash Out")}</button>
      </div>

      {mode && (
        <section className={cardClass}>
          <h3 className={"mb-3 text-lg font-bold"}>
            {mode === "in" ? t("Cash In") : t("Cash Out")}
          </h3>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>{t("Amount ({0})", currencyMark())}</label>
                <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} autoFocus />
              </div>
              <div>
                <label className={labelClass}>{t("Date")}</label>
                <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t("Category")}</label>
              <select name="category" value={form.category} onChange={handleChange} className={inputClass}>
                {(mode === "in" ? CASH_IN_CATEGORIES : CASH_OUT_CATEGORIES).map((c) => <option key={c} value={c}>{t(c)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>{t("Description (optional)")}</label>
              <input name="note" value={form.note} onChange={handleChange} className={inputClass} />
            </div>
            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{t(error)}</p>}
            <div className="flex gap-2">
              <button type="submit" className={primaryButton + " flex-1"}>{t("Save")}</button>
              <button type="button" onClick={() => setMode(null)} className={secondaryButton}>{t("Cancel")}</button>
            </div>
          </form>
        </section>
      )}

      <section className={cardClass}>
        <h3 className="mb-1 text-lg font-bold tracking-tight">{title}</h3>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          {t("Includes cash expenses and cash payments from the khata automatically.")}
        </p>
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t("No cash entries in this period.")}</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {shown.map((f) => (
              <li key={f.key} className={"flex items-center justify-between gap-3 py-3 " + (f.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"text-sm font-medium " + (f.reversed ? "line-through" : "")}>
                    {f.note || tAuto(t(f.label))}
                    {SOURCE_TAG[f.source] && (
                      <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 dark:bg-slate-800">{SOURCE_TAG[f.source]}</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[formatDate(f.date), t(f.category), f.reversed && t("reversed")].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className={"whitespace-nowrap font-semibold tabular-nums " + (f.dir === "in" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                    {f.dir === "in" ? "+" : "−"}{formatMoney(f.amount)}
                  </span>
                  {f.source === "cashbook" && !f.reversed ? (
                    <button onClick={() => handleReverse(f)} title={t("Reverse (undo) this entry")} className="grid h-11 w-11 place-items-center rounded-full text-base text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="undo" /></button>
                  ) : (
                    <span className="w-11" />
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
    <div className={"px-4 py-3 " + cls}>
      <p className="text-sm">{label}</p>
      <p className="text-xl leading-tight font-bold tracking-tight tabular-nums">{formatMoney(value)}</p>
    </div>
  );
}

export default CashbookPage;
