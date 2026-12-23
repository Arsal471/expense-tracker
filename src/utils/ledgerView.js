import { formatDate } from "./helpers";

// 🔎 How the entries of one khata are shown: searched and sorted. Balances are worked out before this
export const SORTS = { newest: "Newest first", oldest: "Oldest first", high: "Highest amount", low: "Lowest amount" };

// ledger = getLedger(...), oldest first. label(entry) = the text its row shows
export function viewLedger(ledger, { search, sort, label }) {
  const q = search.trim().toLowerCase();
  const number = q.replace(/,/g, "");
  const found = ledger.filter(
    (e) => !q || label(e).toLowerCase().includes(q) || String(e.amount).includes(number) || e.date.includes(q) || formatDate(e.date).toLowerCase().includes(q),
  );
  if (sort === "oldest") return found;
  found.reverse();
  if (sort === "high") found.sort((a, b) => b.amount - a.amount);
  if (sort === "low") found.sort((a, b) => a.amount - b.amount);
  return found;
}
