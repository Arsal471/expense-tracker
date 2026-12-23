import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BusinessRow, { RemoveButton } from "../components/BusinessRow";
import BusinessSheet from "../components/BusinessSheet";
import CloudError from "../components/CloudError";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import StepPicker from "../components/StepPicker";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addBusinessEntry, restoreBusinessEntry, reverseBusinessEntry, undoBusinessEntry } from "../data/khata";
import { getCashFlows, cashSummary, monthRange, CASH_IN_CATEGORIES, CASH_OUT_CATEGORIES } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDate, formatMonth, today, startOfWeek } from "../utils/helpers";
import { amountClass, cardClass, headingClass, inButton, outButton, pillClass, secondaryButton } from "../constants/styles";
import { ask } from "../utils/ask";
import { showDone } from "../utils/notice";
import { t, tAuto } from "../i18n";

const PERIODS = { day: t("Day"), week: t("This week"), month: t("Month") };

// 💵 Cashbook: cash at the end = cash at the start + what came in − what went out
function CashbookPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const business = useUserCollection(uid, "business");
  const khata = useKhata();
  const parties = useUserCollection(uid, "customers");

  const [period, setPeriod] = useState("day"); // day | week | month
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));
  const [adding, setAdding] = useState(null); // null | "in" | "out"
  const [openKey, setOpenKey] = useState(null); // the row that is open

  const flows = useMemo(
    () => getCashFlows(business.items, khata.items, parties.items),
    [business.items, khata.items, parties.items],
  );

  const [from, to, title] =
    period === "day"
      ? [day, day, day === today() ? t("Today") : formatDate(day)]
      : period === "week"
        ? [startOfWeek(), today(), t("This week")]
        : [...monthRange(month), formatMonth(month)];

  const summary = cashSummary(flows, from, to);
  const shown = flows.filter((f) => f.date >= from && f.date <= to).reverse();
  const now = to >= today();

  function handleAdd(data) {
    const id = addBusinessEntry(uid, { kind: adding, method: "Cash", ...data });
    setAdding(null);
    navigator.vibrate?.(30);
    showDone((adding === "in" ? t("Cash in saved") : t("Cash out saved")) + " · " + formatMoney(data.amount), [{ label: t("Undo"), onClick: () => undoBusinessEntry(uid, id) }]);
  }

  async function handleRemove(f) {
    if (!(await ask({ text: t("Remove this entry of {0}?", formatMoney(f.amount)), detail: [f.note || t(f.category), t("It stays in the list with a line through it, but does not count.")].join(". "), yes: t("Remove") }))) return;
    reverseBusinessEntry(uid, f.docId);
    showDone(t("Entry removed"), [{ label: t("Undo"), onClick: () => restoreBusinessEntry(uid, f.docId) }]);
  }

  function handleRestore(f) {
    restoreBusinessEntry(uid, f.docId);
    showDone(t("The entry counts again"));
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
    showDone(t("File downloaded"));
  }

  if (business.loading || khata.loading || parties.loading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <CloudError error={business.error || khata.error || parties.error} />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">{t("Cashbook")}</h1>
        <button onClick={exportCsv} className={secondaryButton}><Icon name="download" /> {t("Excel file")}</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(PERIODS).map(([key, label]) => (
          <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)} className={pillClass(period === key)}>{label}</button>
        ))}
      </div>
      {period === "day" && <StepPicker unit="day" value={day} onChange={setDay} />}
      {period === "month" && <StepPicker unit="month" value={month} onChange={setMonth} />}

      {/* 💰 Cash at the end, and how it came to that */}
      <section className={cardClass}>
        <p className="text-sm text-slate-500 dark:text-slate-400">{now ? t("Cash you should have now") : t("Cash at the end of {0}", title)}</p>
        <p className={amountClass + (summary.closing < 0 ? "text-rose-600 dark:text-rose-400" : "")}>{formatMoney(summary.closing)}</p>
        {summary.closing < 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{t("Below zero: some cash that came in is not written here yet.")}</p>}
        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <Stat label={t("At the start")} value={summary.opening} />
          <Stat label={t("Came in")} value={summary.cashIn} color="text-emerald-600 dark:text-emerald-400" />
          <Stat label={t("Went out")} value={summary.cashOut} color="text-rose-600 dark:text-rose-400" />
        </dl>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <button onClick={() => setAdding("in")} className={inButton}><Icon name="down" /> {t("Cash in")}</button>
        <button onClick={() => setAdding("out")} className={outButton}><Icon name="up" /> {t("Cash out")}</button>
      </div>

      <section>
        <h2 className={headingClass}>{title} ({shown.length})</h2>
        <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">{t("Cash payments from the khata and cash shop costs come here by themselves.")}</p>
        {shown.length === 0 ? (
          <p className={cardClass + " text-center text-slate-600 dark:text-slate-300"}>{t("No cash here yet. Tap Cash in when you get cash, and Cash out when you give it.")}</p>
        ) : (
          <ul className={cardClass + " divide-y divide-slate-200 px-1.5 py-1 dark:divide-slate-800"}>
            {shown.map((f) => (
              <BusinessRow
                key={f.key}
                id={f.key}
                dir={f.dir}
                icon={f.dir === "in" ? "down" : "up"}
                title={f.note || tAuto(t(f.label))}
                details={[period !== "day" && formatDate(f.date), f.source === "khata" ? (f.note ? tAuto(f.label) : t("Khata")) : f.note && t(f.category), f.source === "expense" && t("Shop cost")]}
                amount={f.amount}
                removed={f.reversed}
                open={openKey === f.key}
                onToggle={() => setOpenKey(openKey === f.key ? null : f.key)}
              >
                {f.source === "cashbook" && <RemoveButton removed={f.reversed} onRemove={() => handleRemove(f)} onRestore={() => handleRestore(f)} />}
                {f.source === "khata" && <Link to={"/khata/" + f.customerId} className={secondaryButton}><Icon name="book" /> {t("Open khata")}</Link>}
                {f.source === "expense" && <Link to={`/business-expenses?month=${f.date.slice(0, 7)}&show=${f.docId}`} className={secondaryButton}><Icon name="receipt" /> {t("Open in Shop costs")}</Link>}
              </BusinessRow>
            ))}
          </ul>
        )}
      </section>

      {adding && <BusinessSheet kind={adding} categories={adding === "in" ? CASH_IN_CATEGORIES : CASH_OUT_CATEGORIES} cash={cashSummary(flows, "", "9999").closing} onSave={handleAdd} onClose={() => setAdding(null)} />}
    </div>
  );
}

function Stat({ label, value, color = "" }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] leading-tight text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={"font-bold break-words tabular-nums " + color}>{formatMoney(value)}</dd>
    </div>
  );
}

export default CashbookPage;
