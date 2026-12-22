import ur from "./i18n/ur.js";

// 🌐 English / اردو. The English text itself is the key: t("Save") → "محفوظ کریں"
// A text that is missing in ur.js simply shows in English.
// The language is fixed while the app runs: changing it reloads the page, so t() works anywhere.
const KEY = "lang";
// A customer's link says which language it was sent in (?l=ur), until they choose one themselves
const saved = localStorage.getItem(KEY) || (window.location.pathname.startsWith("/k/") && new URLSearchParams(window.location.search).get("l"));
export const lang = saved === "ur" ? "ur" : "en";
export const isUrdu = lang === "ur";

document.documentElement.lang = lang;
document.documentElement.dir = isUrdu ? "rtl" : "ltr";

export function setLang(next) {
  localStorage.setItem(KEY, next);
  window.location.reload();
}

// t("Due {0}", "22 Dec") fills in {0}, {1}...
export function t(text, ...values) {
  const found = (isUrdu && ur[text]) || text;
  return values.length ? found.replace(/\{(\d)\}/g, (_, i) => values[i]) : found;
}

// Keeps numbers like "Rs 500" or "0300-1234567" in the right order inside Urdu text
export const ltr = (text) => (isUrdu && text ? `\u2066${text}\u2069` : text);

// Texts the app wrote into the data itself, e.g. "Loan from Ali". They are stored in English.
const AUTO = [
  [/^Loan from (.+)$/, "Loan from {0}"],
  [/^Loan to (.+)$/, "Loan to {0}"],
  [/^Repaid (.+)$/, "Repaid {0}"],
  [/^(.+) repaid me$/, "{0} repaid me"],
  [/^Payment from (.+)$/, "Payment from {0}"],
  [/^Payment to (.+)$/, "Payment to {0}"],
];
export function tAuto(text) {
  if (!isUrdu) return text;
  for (const [pattern, key] of AUTO) {
    const match = text.match(pattern);
    if (match) return t(key, match[1]);
  }
  return text;
}
