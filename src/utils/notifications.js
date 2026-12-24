// 🔔 The notification list. It is worked out from the data itself, so it is complete on every phone:
//   invite    someone wants to keep a khata together with me (always shown)
//   khata     what the other person of a shared khata did
//   payment   a customer's payment date has come
//   loan      a loan's due date has come
//   expense   a monthly expense was added by itself
import { getLoans } from "./loans";
import { getCustomerBalances, kindOf } from "./khata";
import { cleanEntry } from "./backup";
import { eventText } from "./eventText";
import { formatMoney } from "./helpers";
import { shareEvents } from "./shares";
import { t } from "../i18n";

const DAY = 86400000;
const midnight = (date) => new Date(date + "T00:00:00").getTime();

export const NOTIFY_TYPES = {
  khata: "Shared khata entries",
  payment: "Customer payments due",
  loan: "Loans due",
  expense: "Monthly expenses added",
};
// Everything is on until the user turns it off: settings/profile.notify { khata: false }
export const notifyPrefs = (saved) => Object.fromEntries(Object.keys(NOTIFY_TYPES).map((type) => [type, saved.notify?.[type] !== false]));

export function dueLoans(personal, today) {
  const entries = personal.map((e) => cleanEntry(e));
  return ["lent", "borrowed"].flatMap((side) =>
    getLoans(entries, side).filter((l) => !l.settled && l.dueDate && l.dueDate <= today).map((l) => ({ ...l, side })),
  );
}

export const inviteText = (share) => t("{0} wants to keep a khata together with you", share.names[share.owner] || "Khata");

// [{ id, type, at, text, to, entryId?, action?, side?, due?, button? }], newest first
//   action = what the other person did (khata), side = "lent" | "borrowed" (loan), due = the date it was due
//   button = { label, to }: the next thing to do about it
export function buildNotifications({ uid, groups, invites, customers, khata, personal, business, prefs, today }) {
  const list = invites.map((s) => ({
    id: `invite:${s.docId}:${s.invitedAt}`, type: "invite", at: s.invitedAt, text: inviteText(s), to: "/join/" + s.docId, button: { label: t("Open invitation"), to: "/join/" + s.docId },
  }));
  if (prefs.khata) {
    shareEvents(groups, uid).slice(0, 100).forEach((e) =>
      list.push({ id: e.key, type: "khata", at: e.at, text: eventText(e), to: "/khata/" + e.customerId + (e.entryId ? "?show=" + e.entryId : ""), entryId: e.entryId, action: e.action }),
    );
  }
  if (prefs.payment) {
    getCustomerBalances(customers, khata)
      .filter((c) => kindOf(c) === "customer" && c.balance > 0 && c.dueDate && c.dueDate <= today)
      .forEach((c) =>
        list.push({ id: `pay:${c.docId}:${c.dueDate}`, type: "payment", at: midnight(c.dueDate), due: c.dueDate, text: t("{0} has to pay you {1}", c.name, formatMoney(c.balance)), to: `/khata/${c.docId}`, button: { label: t("Remind"), to: `/khata/${c.docId}?entry=remind` } }),
      );
  }
  if (prefs.loan) {
    dueLoans(personal, today).forEach((l) =>
      list.push({
        id: `loan:${l.id}:${l.dueDate}`, type: "loan", at: midnight(l.dueDate), side: l.side, due: l.dueDate,
        text: t(l.side === "lent" ? "Loan due: {0} has to pay you {1}" : "Loan due: you have to pay {0} {1}", l.person, formatMoney(l.left)),
        to: `/personal?view=loans&side=${l.side}&show=${l.id}`,
        button: { label: l.side === "lent" ? t("Got money back") : t("Pay back"), to: `/personal?view=loans&side=${l.side}&pay=${l.id}` },
      }),
    );
  }
  if (prefs.expense) {
    const from = midnight(today) - 30 * DAY;
    business
      .filter((b) => b.kind === "expense" && b.recurringId && !b.reversed && b.createdAt >= from)
      .forEach((b) =>
        list.push({ id: b.docId, type: "expense", at: b.createdAt, text: t("Monthly expense added: {0}, {1}", b.note || t(b.category), formatMoney(b.amount)), to: `/business-expenses?month=${b.date.slice(0, 7)}&show=${b.docId}` }),
      );
  }
  return list.sort((a, b) => b.at - a.at);
}
