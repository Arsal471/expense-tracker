// 💱 The currency amounts are shown in. It only changes the mark in front of a number, nothing is converted.
// Saved in the cloud (settings/profile.currency) and copied to this phone, so it is known before the first screen.
// Like the language, it stays the same while the app runs: a change reloads the page.
export const CURRENCIES = {
  PKR: { mark: "Rs", name: "Pakistani Rupee" },
  INR: { mark: "INR", name: "Indian Rupee" },
  BDT: { mark: "BDT", name: "Bangladeshi Taka" },
  AED: { mark: "AED", name: "UAE Dirham" },
  SAR: { mark: "SAR", name: "Saudi Riyal" },
  QAR: { mark: "QAR", name: "Qatari Riyal" },
  OMR: { mark: "OMR", name: "Omani Rial" },
  USD: { mark: "$", name: "US Dollar" },
  GBP: { mark: "GBP", name: "British Pound" },
  EUR: { mark: "EUR", name: "Euro" },
};
const KEY = "currency";
let current = CURRENCIES[localStorage.getItem(KEY)] ? localStorage.getItem(KEY) : "PKR";

export const getCurrency = () => current;
export const currencyMark = () => CURRENCIES[current].mark;

export function applyCurrency(code = "PKR") {
  if (!CURRENCIES[code] || code === current) return;
  localStorage.setItem(KEY, code);
  window.location.reload();
}

// A customer's link shows the shop's currency, whatever this phone uses
export function showCurrency(code) {
  if (CURRENCIES[code]) current = code;
}
