import { formatDate, formatMoney } from "./helpers.js";

// 🧮 Khata calculations. Balance sign: > 0 → customer owes you (Lena), < 0 → you owe them (Dena)

export const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Easypaisa", "JazzCash", "Raast", "Other"];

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
    if (!s || e.reversed) return;
    if (e.type === "gave") s.gave += e.amount;
    if (e.type === "got") s.got += e.amount;
    s.count += 1;
    if (e.date > s.lastDate) s.lastDate = e.date;
  });
  return customers.map((c) => {
    const s = stats[c.docId];
    return { ...c, ...s, balance: openingSigned(c) + s.gave - s.got };
  });
}

export function getKhataTotals(list) {
  return list.reduce(
    (t, c) => {
      if (c.balance > 0) t.receivable += c.balance;
      if (c.balance < 0) t.payable += -c.balance;
      return t;
    },
    { receivable: 0, payable: 0 },
  );
}

// Ledger rows oldest → newest with a running balance (reversed rows don't change it)
export function getLedger(customer, entries) {
  let running = openingSigned(customer);
  return entries
    .filter((e) => e.customerId === customer.docId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((e) => {
      if (!e.reversed) running += e.type === "gave" ? e.amount : -e.amount;
      return { ...e, running };
    });
}

// 📱 "0300-1234567" → "923001234567" (WhatsApp needs the country code)
export function toWhatsAppNumber(phone = "") {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = "92" + digits.slice(1);
  if (digits.length === 10 && digits.startsWith("3")) digits = "92" + digits;
  return digits;
}

// 🧾 WhatsApp receipt for one entry. balance = the customer's balance after it
export function receiptMessage({ party, entry, balance, businessName, paymentDetails }) {
  const what = {
    customer: { gave: "Credit (udhaar) given to you", got: "Payment received from you" },
    supplier: { gave: "Payment made to you", got: "Goods taken from you on credit" },
  }[kindOf(party)][entry.type];
  const lines = [`Assalam-o-Alaikum ${party.name},`, "", `${what}: ${formatMoney(entry.amount)}`, `Date: ${formatDate(entry.date)}`];
  if (entry.note) lines.push(`Details: ${entry.note}`);
  if (entry.method) lines.push(`Method: ${entry.method}`);
  lines.push(
    "",
    balance > 0 ? `You now have to pay: ${formatMoney(balance)}` : balance < 0 ? `We now have to pay you: ${formatMoney(-balance)}` : "Your account is now clear.",
  );
  if (balance > 0 && paymentDetails) lines.push(`Pay here: ${paymentDetails}`);
  if (businessName) lines.push("", businessName);
  return lines.join("\n");
}

export const whatsAppLink = (phone, text) => `https://wa.me/${toWhatsAppNumber(phone)}?text=${encodeURIComponent(text)}`;

// 👥 A saved party of the same kind with the same number or the same name (ignoring exceptId), or undefined
export function findDuplicate(parties, { name, phone, kind }, exceptId) {
  const number = toWhatsAppNumber(phone);
  const same = parties.filter((p) => p.docId !== exceptId && kindOf(p) === kind);
  return (
    same.find((p) => number && toWhatsAppNumber(p.phone) === number) ||
    same.find((p) => p.name.toLowerCase() === name.toLowerCase())
  );
}

export function reminderMessage(name, amount, businessName) {
  return (
    `Assalam-o-Alaikum ${name},\n\n` +
    `This is a friendly reminder regarding your outstanding balance of PKR ${amount.toLocaleString("en-PK")}.\n\n` +
    `Please clear your pending payment at your convenience.\n\nThank you!` +
    (businessName ? `\n${businessName}` : "")
  );
}

// 🏷️ Words per party type. Math is the same for both:
//    "gave" → balance goes up (they owe you more / you owe them less)
//    "got"  → balance goes down
export const PARTY = {
  customer: {
    plural: "Customers",
    gave: "You Gave (Udhaar)",
    got: "You Got (Payment)",
    gaveNote: "Udhaar given",
    gaveShort: "Total gave",
    gotShort: "Total got",
    gotNote: "Payment received",
    methodOn: "got", // which entry type asks for a payment method
  },
  supplier: {
    plural: "Suppliers",
    gave: "You Paid (Payment)",
    got: "Purchase (on credit)",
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
  if (n > 0) return `${formatMoney(n)} to get`;
  if (n < 0) return `${formatMoney(-n)} to give`;
  return formatMoney(0);
}
