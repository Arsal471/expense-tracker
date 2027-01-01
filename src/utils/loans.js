import { t } from "../i18n";
import { round2 } from "./round";

// 🤝 Loans as a list: each "lend" (or "borrow") entry is one loan, and the money paid back is taken off it.
// The entries are the same ones the Personal page uses, so balances there always match.
//   lend / borrow   { ..., dueDate }   dueDate is optional
//   collect / repay { ..., loanId }    loanId says which loan was paid; older entries don't have it

export const SIDES = {
  lent: { loan: "lend", payment: "collect" },
  borrowed: { loan: "borrow", payment: "repay" },
};

const personKey = (e) => e.category.trim().toLowerCase();
const byDate = (a, b) => a.date.localeCompare(b.date) || a.id - b.id;

// The title the app writes itself when no note was typed
export const autoTitle = (type, person) =>
  ({
    borrow: `Loan from ${person}`,
    lend: `Loan to ${person}`,
    repay: `Repaid ${person}`,
    collect: `${person} repaid me`,
  })[type];

// [{ id, person, amount, date, dueDate, note, paid, left, settled, settledOn, payments: [{ entry, amount }] }]
// Payments without a loanId (or more than that loan needs) pay the person's oldest loans first.
export function getLoans(entries, side = "lent") {
  const { loan: loanType, payment: paymentType } = SIDES[side];
  const loans = entries
    .filter((e) => e.type === loanType)
    .sort(byDate)
    .map((e) => ({
      id: e.id,
      person: e.category,
      amount: e.amount,
      date: e.date,
      dueDate: e.dueDate || "",
      note: e.title === autoTitle(e.type, e.category) ? "" : e.title,
      entry: e,
      key: personKey(e),
      paid: 0,
      left: e.amount,
      payments: [],
    }));

  // takes what it can off one loan and returns the money that is left over
  const pay = (loan, entry, money) => {
    const part = Math.min(money, loan.left);
    if (part <= 0) return money;
    loan.paid = round2(loan.paid + part);
    loan.left = round2(loan.left - part);
    loan.payments.push({ entry, amount: part });
    return round2(money - part);
  };

  const payments = entries.filter((e) => e.type === paymentType).sort(byDate);
  const rest = payments.map((entry) => {
    const loan = loans.find((l) => l.id === entry.loanId && l.key === personKey(entry));
    return { entry, money: loan ? pay(loan, entry, entry.amount) : entry.amount };
  });
  rest.forEach(({ entry, money }) => {
    loans.filter((l) => l.key === personKey(entry)).forEach((l) => (money = pay(l, entry, money)));
  });

  return loans.map((l) => {
    const settled = l.left <= 0;
    l.payments.sort((a, b) => byDate(a.entry, b.entry));
    return { ...l, settled, settledOn: settled ? l.payments.at(-1)?.entry.date || l.date : "" };
  });
}

// The payments that were made only for these loans. When the loans are deleted these go too, otherwise they
// would count as money from nowhere. A payment shared with another loan (old entries without a loanId) stays.
export function paymentsOf(loans) {
  const parts = new Map(); // how much of each payment belongs to these loans
  loans.forEach((l) => l.payments.forEach((p) => parts.set(p.entry, round2((parts.get(p.entry) || 0) + p.amount))));
  return [...parts].filter(([entry, amount]) => amount === round2(entry.amount)).map(([entry]) => entry);
}

// { total, paid, left } for a list from getLoans()
export function loanTotals(loans) {
  return loans.reduce(
    (sum, l) => ({ total: round2(sum.total + l.amount), paid: round2(sum.paid + l.paid), left: round2(sum.left + l.left) }),
    { total: 0, paid: 0, left: 0 },
  );
}

// Active loans: nearest due date first, loans without a due date after them (oldest first)
export const sortActive = (loans) =>
  loans
    .filter((l) => !l.settled)
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.date.localeCompare(b.date));

// 💬 What the other person gets about a new loan or a payment (event = "loan" | "loanPayment"). Amounts and date are ready texts
const MESSAGE = {
  lent: { loan: "I lent you {0} on {1}.", loanPayment: "I got {0} back from you on {1}. Still to pay: {2}." },
  borrowed: { loan: "I borrowed {0} from you on {1}.", loanPayment: "I paid you back {0} on {1}. I still owe you {2}." },
};
export const loanMessage = ({ event, side, name, amount, date, left, from }) =>
  [t("Assalam-o-Alaikum {0},", name), "", t(MESSAGE[side][event], amount, date, left), ...(from ? ["", from] : [])].join("\n");
