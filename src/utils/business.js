// 💼 Business money: expenses, cashbook, and cash from khata payments
// "business" collection docs: { kind: "expense" | "in" | "out", amount, date, category, method, note, createdAt, reversed }
import { counts, kindOf } from "./khata.js";
import { round2 } from "./round.js";

export const EXPENSE_CATEGORIES = [
  "Rent", "Electricity", "Gas", "Internet", "Employee Salaries", "Transportation",
  "Maintenance", "Marketing", "Packaging", "Office Supplies", "Food", "Other Expenses",
];
export const CASH_IN_CATEGORIES = ["Cash Sales", "Other Income", "Owner Investment", "Cash Transfer Received", "Opening Cash"];
export const CASH_OUT_CATEGORIES = ["Cash Purchases", "Owner Withdrawal", "Other Payments"];

// Every movement of CASH, from all sources, as
// { key, date, dir: "in" | "out", amount, label, category, source: "cashbook" | "expense" | "khata", createdAt, reversed, docId }
// - cashbook entries are always cash
// - business expenses count only when paid in Cash
// - khata payments count only when paid in Cash (customer paid you → in, you paid a supplier → out)
export function getCashFlows(business, khata, parties) {
  const flows = [];
  business.forEach((b) => {
    if (b.kind === "in" || b.kind === "out") {
      flows.push({ ...b, key: b.docId, dir: b.kind, label: b.note || b.category, source: "cashbook" });
    } else if (b.kind === "expense" && b.method === "Cash") {
      flows.push({ ...b, key: b.docId, dir: "out", label: b.note || b.category, source: "expense" });
    }
  });
  const byId = Object.fromEntries(parties.map((p) => [p.docId, p]));
  khata.forEach((e) => {
    const party = byId[e.customerId];
    if (!party || e.method !== "Cash" || e.noCash || (!e.reversed && !counts(e))) return;
    const kind = kindOf(party);
    if (kind === "customer" && e.type === "got") {
      flows.push({ ...e, key: "k" + e.docId, dir: "in", label: `Payment from ${party.name}`, category: "Customer Payment", source: "khata" });
    }
    if (kind === "supplier" && e.type === "gave") {
      flows.push({ ...e, key: "k" + e.docId, dir: "out", label: `Payment to ${party.name}`, category: "Supplier Payment", source: "khata" });
    }
  });
  return flows.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

// Opening / in / out / closing for dates from..to (inclusive, "YYYY-MM-DD")
export function cashSummary(flows, from, to) {
  let opening = 0, cashIn = 0, cashOut = 0;
  flows.forEach((f) => {
    if (f.reversed) return;
    const signed = f.dir === "in" ? f.amount : -f.amount;
    if (f.date < from) opening += signed;
    else if (f.date <= to) {
      if (f.dir === "in") cashIn += f.amount;
      else cashOut += f.amount;
    }
  });
  return { opening: round2(opening), cashIn: round2(cashIn), cashOut: round2(cashOut), closing: round2(opening + cashIn - cashOut) };
}

// "2026-12" → ["2026-12-01", "2026-12-31"]
export function monthRange(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return [month + "-01", month + "-" + String(last).padStart(2, "0")];
}

export function sumExpenses(list, from, to) {
  return round2(list
    .filter((b) => b.kind === "expense" && !b.reversed && b.date >= from && b.date <= to)
    .reduce((s, b) => s + b.amount, 0));
}
