import { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { useSettings } from "../data/settings";
import { counts, formatPhone, getCustomerBalances, getKhataTotals, kindOf, PARTY } from "../utils/khata";
import { getCashFlows, cashSummary, monthRange } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoneyEn as formatMoney, formatDateEn as formatDate, formatMonthEn, formatMonth, today } from "../utils/helpers";
import { cardClass, inputClass, secondaryButton } from "../constants/styles";
import Icon from "../components/Icon";
import { t, ltr, isUrdu } from "../i18n";

// 📊 Business reports: each one can be downloaded as PDF or CSV
function ReportsPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const settings = useSettings(user);
  const parties = useUserCollection(uid, "customers");
  const khata = useKhata();
  const business = useUserCollection(uid, "business");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [busy, setBusy] = useState("");

  const reports = useMemo(() => {
    const [from, to] = monthRange(month);
    const period = formatMonthEn(month); // files are in English
    const list = getCustomerBalances(parties.items, khata.items);
    const totals = getKhataTotals(list);
    const byId = Object.fromEntries(parties.items.map((p) => [p.docId, p]));
    const inMonth = (e) => e.date >= from && e.date <= to;
    const rs = formatMoney;

    const receivable = list.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance);
    const payable = list.filter((c) => c.balance < 0).sort((a, b) => a.balance - b.balance);

    const flows = getCashFlows(business.items, khata.items, parties.items);
    const cash = cashSummary(flows, from, to);
    const cashRows = flows.filter(inMonth);

    const expenses = business.items.filter((b) => b.kind === "expense" && !b.reversed && inMonth(b)).sort((a, b) => a.date.localeCompare(b.date));
    const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);

    // income = cash-in entries + every customer payment (any method)
    const income = [
      ...business.items.filter((b) => b.kind === "in" && !b.reversed && inMonth(b)).map((b) => [b.date, b.category, b.note || "", "Cash", b.amount]),
      ...khata.items
        .filter((e) => counts(e) && inMonth(e) && e.type === "got" && kindOf(byId[e.customerId]) === "customer" && byId[e.customerId])
        .map((e) => [e.date, "Customer Payment", byId[e.customerId].name, e.method || "", e.amount]),
    ].sort((a, b) => a[0].localeCompare(b[0]));
    const incomeTotal = income.reduce((s, r) => s + r[4], 0);

    const txns = khata.items
      .filter((e) => inMonth(e) && byId[e.customerId])
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
      .map((e) => {
        const p = byId[e.customerId];
        const w = PARTY[kindOf(p)];
        return [e.date, p.name, kindOf(p), e.type === "gave" ? w.gaveNote : w.gotNote, e.note || "", e.method || "", e.amount, e.reversed ? "Reversed" : counts(e) ? "" : e.approval === "pending" ? "Pending" : "Rejected"];
      });

    return [
      {
        id: "receivable", icon: "down", title: "Customer Outstanding / Receivables", subtitle: "As of today", filename: `receivables-${today()}`,
        summary: [["Total to get", rs(totals.receivable)], ["Customers pending", receivable.length]],
        head: ["Name", "Mobile", "Due date", "Last entry", "Outstanding"],
        body: receivable.map((c) => [c.name, formatPhone(c.phone), c.dueDate ? formatDate(c.dueDate) : "", c.lastDate ? formatDate(c.lastDate) : "", c.balance]),
      },
      {
        id: "payable", icon: "up", title: "Supplier Payable / Payables", subtitle: "As of today", filename: `payables-${today()}`,
        summary: [["Total to give", rs(totals.payable)], ["Parties", payable.length]],
        head: ["Name", "Type", "Mobile", "Last entry", "Payable"],
        body: payable.map((c) => [c.name, kindOf(c), formatPhone(c.phone), c.lastDate ? formatDate(c.lastDate) : "", -c.balance]),
      },
      {
        id: "cashbook", icon: "cash", title: "Monthly Cashbook", subtitle: period, filename: `cashbook-${month}`,
        summary: [["Opening cash", rs(cash.opening)], ["Cash in", rs(cash.cashIn)], ["Cash out", rs(cash.cashOut)], ["Closing cash", rs(cash.closing)]],
        head: ["Date", "Description", "Category", "Cash in", "Cash out", "Status"],
        body: cashRows.map((f) => [f.date, f.label, f.category, f.dir === "in" ? f.amount : "", f.dir === "out" ? f.amount : "", f.reversed ? "Reversed" : ""]),
      },
      {
        id: "expenses", icon: "receipt", title: "Business Expense Report", subtitle: period, filename: `business-expenses-report-${month}`,
        summary: [["Total expenses", rs(expenseTotal)], ["Entries", expenses.length]],
        head: ["Date", "Category", "Description", "Method", "Amount"],
        body: expenses.map((e) => [e.date, e.category, e.note || "", e.method || "", e.amount]),
      },
      {
        id: "income", icon: "plus", title: "Income Report", subtitle: period, filename: `income-${month}`,
        summary: [["Total income", rs(incomeTotal)], ["Entries", income.length]],
        head: ["Date", "Source", "From / note", "Method", "Amount"],
        body: income,
      },
      {
        id: "history", icon: "book", title: "Khata Transaction History", subtitle: period, filename: `transactions-${month}`,
        summary: [["Entries", txns.length]],
        head: ["Date", "Party", "Type", "Entry", "Description", "Method", "Amount", "Status"],
        body: txns,
      },
    ];
  }, [month, parties.items, khata.items, business.items]);

  async function pdf(r) {
    setBusy(r.id);
    try {
      const { downloadTablePdf } = await import("../utils/tablePdf");
      // money columns are numbers in the data; show them as "Rs 1,000" in the PDF
      const body = r.body.map((row) => row.map((v) => (typeof v === "number" ? formatMoney(v) : v)));
      downloadTablePdf({ ...r, body }, { businessName: settings.businessName, email: user.email });
    } finally {
      setBusy("");
    }
  }

  function csv(r) {
    downloadCsv(r.filename + ".csv", [[r.title, r.subtitle], ...r.summary, [], r.head, ...r.body]);
  }

  if (parties.loading || khata.loading || business.loading || settings.loading) {
    return <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t("Loading...")}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight">{t("Reports")}</h2>
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {t("Month")}
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass + " max-w-44"} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {reports.map((r) => (
          <section key={r.id} className={cardClass}>
            <p className="font-semibold"><Icon name={r.icon} className="me-1 text-lg text-indigo-600 dark:text-indigo-300" /> {t(r.title)}</p>
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">{r.subtitle === "As of today" ? t("As of today") : formatMonth(month)} · {t("{0} rows", r.body.length)}</p>
            <p className="mb-3 text-sm tabular-nums">{r.summary.map(([l, v]) => `${t(l)}: ${ltr(v)}`).join(" · ")}</p>
            <div className="flex gap-2">
              <button onClick={() => pdf(r)} disabled={busy === r.id} className={secondaryButton + " px-3 py-1.5 text-xs disabled:opacity-50"}>
                {busy === r.id ? t("Preparing...") : <><Icon name="download" /> PDF</>}
              </button>
              <button onClick={() => csv(r)} className={secondaryButton + " px-3 py-1.5 text-xs"}><Icon name="download" /> CSV</button>
            </div>
          </section>
        ))}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {isUrdu && t("PDF and CSV files are in English.") + " "}
        {t("On a phone, open the downloaded file and use Share to send it on WhatsApp or email.")}
      </p>
    </div>
  );
}

export default ReportsPage;
