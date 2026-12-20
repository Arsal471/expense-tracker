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

export function reminderMessage(name, amount, businessName) {
  return (
    `Assalam-o-Alaikum ${name},\n\n` +
    `This is a friendly reminder regarding your outstanding balance of PKR ${amount.toLocaleString("en-PK")}.\n\n` +
    `Please clear your pending payment at your convenience.\n\nThank you!` +
    (businessName ? `\n${businessName}` : "")
  );
}
