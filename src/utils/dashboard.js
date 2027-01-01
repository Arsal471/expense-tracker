// 📊 Numbers for the Home page. Personal entries, business entries and khata payments are put in one list of "moves".
import { counts, kindOf } from "./khata.js";
import { monthRange } from "./business.js";
import { startOfWeek, today } from "./helpers.js";
import { round2 } from "./round.js";

const PERSONAL_IN = ["income", "borrow", "collect"];
const PERSONAL_OUT = ["expense", "lend", "repay"]; // savings only move between your own pots, so they are left out

// "YYYY-MM-DD" + n days
export function addDays(date, n) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// period: "week" | "month" | "custom" → [from, to]
export function periodRange(period, from, to) {
  if (period === "week") return [startOfWeek(), addDays(startOfWeek(), 6)];
  if (period === "custom" && from && to) return from <= to ? [from, to] : [to, from];
  return monthRange(today().slice(0, 7));
}

// Every time money really came in or went out: { date, dir: "in" | "out", amount, spent, category, area }
// spent = true for expenses only (a loan you gave is money out, but it is not spent)
// Udhaar and goods on credit are not here: no money moved yet.
export function getMoves({ entries, business, khata, parties }) {
  const moves = [];
  entries.forEach((e) => {
    const dir = PERSONAL_IN.includes(e.type) ? "in" : PERSONAL_OUT.includes(e.type) ? "out" : null;
    if (dir) moves.push({ date: e.date, dir, amount: e.amount, spent: e.type === "expense", category: e.category, area: "personal" });
  });
  business.forEach((b) => {
    if (b.reversed) return;
    const spent = b.kind === "expense";
    moves.push({ date: b.date, dir: b.kind === "in" ? "in" : "out", amount: b.amount, spent, category: b.category, area: "business" });
  });
  const kinds = Object.fromEntries(parties.map((p) => [p.docId, kindOf(p)]));
  khata.forEach((e) => {
    const kind = kinds[e.customerId];
    if (!kind || !counts(e) || e.noCash) return; // noCash: from before this user joined a shared khata
    if (kind === "customer" && e.type === "got") moves.push({ date: e.date, dir: "in", amount: e.amount, spent: false, area: "khata" });
    if (kind === "supplier" && e.type === "gave") moves.push({ date: e.date, dir: "out", amount: e.amount, spent: false, area: "khata" });
  });
  return moves;
}

export const inRange = (list, from, to) => list.filter((m) => m.date >= from && m.date <= to);

export function sumMoves(moves) {
  const total = { in: 0, out: 0, spent: 0, personal: 0, business: 0 };
  moves.forEach((m) => {
    total[m.dir] += m.amount;
    if (m.spent) {
      total.spent += m.amount;
      total[m.area] += m.amount;
    }
  });
  const rounded = Object.fromEntries(Object.entries(total).map(([key, n]) => [key, round2(n)]));
  return { ...rounded, net: round2(total.in - total.out) };
}

const OTHER = "Other";
export const CHART_COLORS = 7;

function spentPerCategory(moves) {
  const sums = {};
  moves.forEach((m) => {
    if (!m.spent) return;
    const name = !m.category || m.category === "Other Expenses" ? OTHER : m.category;
    sums[name] = (sums[name] || 0) + m.amount;
  });
  return Object.entries(sums)
    .map(([name, amount]) => ({ name, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

// Pie slices for the period: [{ name, amount, color }], biggest first, the small ones together as "Other" (color 0).
// A category keeps its colour when the period changes: colours are given out using ALL expenses, not just the shown ones.
export function categorySlices(allMoves, shownMoves) {
  const shown = spentPerCategory(shownMoves);
  const named = shown.filter((c) => c.name !== OTHER);
  const top = named.slice(0, CHART_COLORS);
  const other = shown.filter((c) => !top.includes(c)).reduce((sum, c) => round2(sum + c.amount), 0);

  const favourites = spentPerCategory(allMoves).filter((c) => c.name !== OTHER).slice(0, CHART_COLORS).map((c) => c.name);
  const used = new Set(top.map((c) => favourites.indexOf(c.name) + 1).filter(Boolean));
  const free = Array.from({ length: CHART_COLORS }, (_, i) => i + 1).filter((n) => !used.has(n));
  const slices = top.map((c) => ({ ...c, color: favourites.indexOf(c.name) + 1 || free.shift() }));
  return other > 0 ? [...slices, { name: OTHER, amount: other, color: 0 }] : slices;
}

// Spending over time: [{ from, to, amount }]. One bar per day, or per week / month when the period is long.
export function spendingBars(moves, from, to) {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  const unit = days <= 31 ? "day" : days <= 184 ? "week" : "month";
  const bars = [];
  for (let start = from; start <= to; ) {
    const end = unit === "day" ? start : unit === "week" ? addDays(start, 6) : monthRange(start.slice(0, 7))[1];
    bars.push({ from: start, to: end < to ? end : to, amount: 0 });
    start = addDays(end, 1);
  }
  moves.forEach((m) => {
    if (!m.spent) return;
    const bar = bars.find((b) => m.date >= b.from && m.date <= b.to);
    if (bar) bar.amount = round2(bar.amount + m.amount);
  });
  return { unit, bars };
}

// 830 → 1000, 4200 → 5000: a round number for the top of a chart
export function niceMax(n) {
  if (n <= 0) return 100;
  const step = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 5, 10].map((k) => k * step).find((v) => v >= n);
}
