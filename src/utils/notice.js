// 💬 One small message bar at the bottom of the screen, e.g. "Entry deleted · Undo".
// Any file can call showNotice(); <NoticeBar /> in App.jsx shows it.
//   text        what to say
//   tone        "success" or "error": a green tick or a red sign in front
//   action      { label, onClick } or { label, href } (opens in a new tab)
//   actions     more than one of them
//   important   the user must read this: news does not replace it
//   news        something that came in by itself, not from what the user just did
//   seconds     how long it stays
//   onExpire    runs when it goes away WITHOUT the action being used
import { t } from "../i18n";

let current = null;
let timer = null;
const listeners = new Set();

function set(notice) {
  current = notice;
  listeners.forEach((fn) => fn());
}

function expire() {
  clearTimeout(timer);
  const old = current;
  if (!old) return;
  set(null);
  old.onExpire?.();
}

export function showNotice({ seconds = 8, action, actions = action ? [action] : [], ...notice }) {
  if (notice.news && current?.important) return; // the bell still shows it
  expire(); // the new message replaces the old one
  set({ ...notice, actions, key: Date.now() + Math.random() });
  timer = setTimeout(expire, seconds * 1000);
}

// ✓ Something the user did has worked. Offline it is only on this phone for now, so say that too
// actions = what can be done next, e.g. Undo
export const showDone = (text, actions = []) =>
  showNotice({ tone: "success", seconds: actions.length ? 12 : 4, actions, text: navigator.onLine ? text : text + " · " + t("Saved on this phone, it goes online by itself later.") });

export const closeNotice = expire;

export function runNoticeAction(action) {
  clearTimeout(timer);
  set(null);
  action.onClick?.();
}

export const subscribeNotice = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getNotice = () => current;
