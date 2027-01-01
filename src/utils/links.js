// 🔗 What a customer sees when they open their khata link
import { getCurrency } from "./currency";
import { lang, t } from "../i18n";
import { counts, getLedger, openingSigned } from "./khata";
import { round2 } from "./round";

const MAX_ENTRIES = 200; // older entries are added up into the opening balance

export const linkUrl = (token) => `${window.location.origin}/k/${token}?l=${lang}`;

export const linkMessage = ({ name, businessName, url }) =>
  [
    t("Assalam-o-Alaikum {0},", name),
    "",
    t("You can see your khata here:"),
    url,
    "",
    t("Please check it and tap whether it is right or wrong."),
    ...(businessName ? ["", businessName] : []),
  ].join("\n");

// Only what the customer needs: no phone, address, private notes or photos
export function linkContent({ customer, entries, businessName, paymentDetails }) {
  const ledger = getLedger(customer, entries).filter(counts);
  const hidden = ledger.length - MAX_ENTRIES;
  const opening = hidden > 0 ? ledger[hidden - 1].running : openingSigned(customer);
  return {
    businessName,
    name: customer.name,
    paymentDetails,
    currency: getCurrency(),
    opening,
    balance: ledger.length ? ledger[ledger.length - 1].running : opening,
    entries: ledger.slice(Math.max(0, hidden)).map((e) => ({
      id: e.docId,
      type: e.type,
      amount: e.amount,
      date: e.date,
      note: e.note || "",
      method: e.method || "",
    })),
  };
}

// Same text = same content (Firestore gives the fields back in its own order)
export const contentKey = (c) =>
  JSON.stringify([
    c.businessName, c.name, c.paymentDetails, c.opening, c.balance, c.currency || "PKR",
    c.entries.map((e) => [e.id, e.type, e.amount, e.date, e.note, e.method]),
  ]);

// Entries with the balance after each one, newest first
export function linkRows({ opening, entries }) {
  let running = opening;
  return entries
    .map((e) => {
      running = round2(running + (e.type === "gave" ? e.amount : -e.amount));
      return { ...e, running };
    })
    .reverse();
}
