import { t } from "../i18n";

// ❓ The app's own "are you sure?" pop-up.
//   if (!(await ask({ text: t("Delete this entry?"), yes: t("Delete") }))) return;
//   text     the question
//   detail   a second, smaller line, e.g. which entry it is
//   yes      what the red button says
// <ConfirmDialog /> in App.jsx shows it. Resolves to true only when the red button was tapped.

// The detail line for several items: the first three, then how many more
export const listed = (names) => names.slice(0, 3).join(t(", ")) + (names.length > 3 ? " " + t("and {0} more", names.length - 3) : "");

let current = null;
const listeners = new Set();

function set(next) {
  current = next;
  listeners.forEach((fn) => fn());
}

export function ask(question) {
  current?.resolve(false); // a new question replaces the old one
  return new Promise((resolve) => set({ ...question, resolve }));
}

export function answerAsk(yes) {
  const question = current;
  set(null);
  question?.resolve(yes);
}

export const subscribeAsk = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getAsk = () => current;
