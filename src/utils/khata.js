import { isPhone, toWhatsAppNumber } from "./phone";
import { t } from "../i18n";
import { formatDate, formatMoney } from "./helpers";
import { round2 } from "./round";

// 🧮 Khata calculations. Balance sign: > 0 → customer owes you (Lena), < 0 → you owe them (Dena)

export const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Easypaisa", "JazzCash", "Raast", "Other"];

// Does this entry count in balances? Not when reversed, or (shared khata) while the other person has not accepted it
export const counts = (e) => !e.reversed && e.counted !== false;

// A deleted person with old entries is only hidden, so the cashbook and reports of past months stay right
export const notDeleted = (c) => !c.deletedAt;

export function openingSigned(c) {
  const amount = Number(c.openingBalance) || 0;
  return c.openingType === "payable" ? -amount : amount;
}

// [{ ...customer, gave, got, balance, lastDate, count }]
export function getCustomerBalances(customers, entries) {
  const stats = {};
  customers.forEach((c) => {
    stats[c.docId] = { gave: 0, got: 0, lastDate: "", count: 0 };
  });
  entries.forEach((e) => {
    const s = stats[e.customerId];
    if (!s || !counts(e)) return;
    if (e.type === "gave") s.gave += e.amount;
    if (e.type === "got") s.got += e.amount;
    s.count += 1;
    if (e.date > s.lastDate) s.lastDate = e.date;
  });
  return customers.map((c) => {
    const s = stats[c.docId];
    return { ...c, ...s, gave: round2(s.gave), got: round2(s.got), balance: round2(openingSigned(c) + s.gave - s.got) };
  });
}

// A customer who owes me and has a date to pay by
export const hasDue = (c) => kindOf(c) === "customer" && c.balance > 0 && Boolean(c.dueDate);

export function getKhataTotals(list) {
  const { receivable, payable } = list.reduce(
    (t, c) => {
      if (c.balance > 0) t.receivable += c.balance;
      if (c.balance < 0) t.payable += -c.balance;
      return t;
    },
    { receivable: 0, payable: 0 },
  );
  return { receivable: round2(receivable), payable: round2(payable) };
}

// Ledger rows oldest → newest with a running balance (reversed and not accepted rows don't change it)
export function getLedger(customer, entries) {
  let running = openingSigned(customer);
  return entries
    .filter((e) => e.customerId === customer.docId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((e) => {
      if (counts(e)) running = round2(running + (e.type === "gave" ? e.amount : -e.amount));
      return { ...e, running };
    });
}

// ⏱️ How a customer pays: { days, onTime, withDue }
//   days     average days from taking udhaar to paying it (oldest udhaar is paid first), or null if not known yet
//   withDue  payments made while a due date was set, onTime = how many of them came by that date
export function payRecord(customer, entries) {
  const opening = openingSigned(customer);
  const debts = opening > 0 ? [{ left: opening, date: "" }] : []; // the opening balance has no date
  let advance = Math.max(0, -opening);
  let paid = 0;
  let paidDays = 0;
  let onTime = 0;
  let withDue = 0;
  getLedger(customer, entries).forEach((e) => {
    if (!counts(e)) return;
    if (e.type === "gave") {
      const fromAdvance = Math.min(advance, e.amount);
      advance = round2(advance - fromAdvance);
      const left = round2(e.amount - fromAdvance);
      if (left > 0) debts.push({ left, date: e.date });
      return;
    }
    if (e.dueDate) {
      withDue += 1;
      if (e.date <= e.dueDate) onTime += 1;
    }
    let money = e.amount;
    while (money > 0 && debts.length > 0) {
      const debt = debts[0];
      const part = Math.min(money, debt.left);
      if (debt.date) {
        paid += part;
        paidDays += part * ((Date.parse(e.date) - Date.parse(debt.date)) / 86400000);
      }
      money = round2(money - part);
      debt.left = round2(debt.left - part);
      if (debt.left <= 0) debts.shift();
    }
    advance = round2(advance + money);
  });
  return { days: paid > 0 ? Math.round(paidDays / paid) : null, onTime, withDue };
}

// The one way numbers are saved and shown: "+923001234567". Text that is no phone number stays as it is
export function formatPhone(phone = "") {
  const digits = toWhatsAppNumber(phone);
  return isPhone(phone) ? "+" + digits : phone.trim();
}

// Finds "0300", "300", "+92 300" and "92300" in the same number
export function phoneMatches(phone, search) {
  const typed = search.replace(/\D/g, "").replace(/^0+/, "");
  return typed !== "" && !/[^\d\s()+.-]/.test(search) && toWhatsAppNumber(phone).includes(typed);
}

// 🧾 WhatsApp receipt for one entry. balance = the customer's balance after it
export function receiptMessage({ party, entry, balance: after, businessName, paymentDetails, link }) {
  const balance = round2(after);
  const what = {
    customer: { gave: "Credit (udhaar) given to you", got: "Payment received from you" },
    supplier: { gave: "Payment made to you", got: "Goods taken from you on credit" },
  }[kindOf(party)][entry.type];
  const lines = [t("Assalam-o-Alaikum {0},", party.name), "", `${t(what)}: ${formatMoney(entry.amount)}`, t("Date: {0}", formatDate(entry.date))];
  if (entry.note) lines.push(t("Details: {0}", entry.note));
  if (entry.method) lines.push(t("Method: {0}", t(entry.method)));
  lines.push(
    "",
    balance > 0 ? t("You now have to pay: {0}", formatMoney(balance)) : balance < 0 ? t("We now have to pay you: {0}", formatMoney(-balance)) : t("Your account is now clear."),
  );
  if (balance > 0 && paymentDetails) lines.push(t("Pay here: {0}", paymentDetails));
  if (link) lines.push(t("See your full khata: {0}", link));
  if (businessName) lines.push("", businessName);
  return lines.join("\n");
}

export const whatsAppLink = (phone, text) => `https://wa.me/${toWhatsAppNumber(phone)}?text=${encodeURIComponent(text)}`;

// "?&body=" works on both Android and iPhone
export const smsLink = (phone, text) => `sms:${formatPhone(phone).replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`;

// 👥 A saved party of the same kind with the same number or the same name (ignoring exceptId), or undefined
export function findDuplicate(parties, { name, phone, kind }, exceptId) {
  const number = toWhatsAppNumber(phone);
  const same = parties.filter((p) => notDeleted(p) && p.docId !== exceptId && kindOf(p) === kind);
  return (
    same.find((p) => number && toWhatsAppNumber(p.phone) === number) ||
    same.find((p) => p.name.toLowerCase() === name.toLowerCase())
  );
}

// 🏷️ Words per party type, in English (PDFs use them as they are, screens put them through t()). Math is the same for both:
//    "gave" → balance goes up (they owe you more / you owe them less)
//    "got"  → balance goes down
export const PARTY = {
  customer: {
    plural: "Customers",
    gaveSay: "You gave", // short, on buttons and rows
    gotSay: "You got",
    gaveTo: "You gave {0}",
    gotFrom: "You got from {0}",
    gaveNote: "Udhaar given",
    gaveShort: "Total gave",
    gotShort: "Total got",
    gotNote: "Payment received",
    methodOn: "got", // which entry type asks for a payment method
  },
  supplier: {
    plural: "Suppliers",
    gaveSay: "You paid",
    gotSay: "You bought",
    gaveTo: "You paid {0}",
    gotFrom: "You bought from {0} on credit",
    gaveNote: "Payment made",
    gaveShort: "Total paid",
    gotShort: "Purchases",
    gotNote: "Purchase on credit",
    methodOn: "gave",
  },
};

export const kindOf = (party) => (party?.kind === "supplier" ? "supplier" : "customer");

// 4500 → "Rs 4,500 to get", -700 → "Rs 700 to give", 0 → "Rs 0"
export function balanceText(n, formatMoney) {
  if (n > 0) return t("{0} to get", formatMoney(n));
  if (n < 0) return t("{0} to give", formatMoney(-n));
  return formatMoney(0);
}

export { isPhone, toWhatsAppNumber };
