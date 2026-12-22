import { useEffect } from "react";
import { formatMoney } from "../utils/helpers";
import { t, tAuto } from "../i18n";

// 🔔 Small coloured message at the top for 2 seconds after saving an entry
// toast = { entry, action: "added" | "updated", key } — key changes every time, so a new toast restarts
const COLORS = {
  expense: "bg-rose-600",
  income: "bg-emerald-600",
  saving: "bg-sky-600",
  withdrawal: "bg-sky-600",
  borrow: "bg-amber-600",
  lend: "bg-amber-600",
  repay: "bg-amber-600",
  collect: "bg-amber-600",
};

// What the toast says for each type
function message({ type, title, amount, category }) {
  const rs = formatMoney(amount);
  return {
    expense: t("Expense added · {0} · {1}", title, rs),
    income: t("Income added · {0} · {1}", title, rs),
    saving: t("{0} saved to {1}", rs, category),
    withdrawal: t("{0} withdrawn from {1}", rs, category),
    borrow: t("Borrowed {0} from {1}", rs, category),
    lend: t("Lent {0} to {1}", rs, category),
    repay: t("Repaid {0} to {1}", rs, category),
    collect: t("{0} repaid you {1}", category, rs),
  }[type];
}

function Toast({ toast, onDone }) {
  // ⏱️ hide after 2 seconds (and clear the timer if a new toast comes first)
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(onDone, 2000);
    return () => clearTimeout(id);
  }, [toast, onDone]);

  if (!toast) return null;

  const text =
    toast.action === "updated" ? t("Updated · {0}", tAuto(toast.entry.title)) : message(toast.entry);

  return (
    <div
      key={toast.key} // new key → React makes a fresh element → the animation plays again
      role="status"
      aria-live="polite"
      className={
        "toast-anim fixed left-1/2 top-4 z-[60] w-[min(92vw,26rem)] rounded-xl px-4 py-3 text-center text-sm font-semibold text-white shadow-lg " +
        COLORS[toast.entry.type]
      }
      style={{ top: "max(1rem, env(safe-area-inset-top))" }} // stay below the phone's notch
    >
      {text}
    </div>
  );
}

export default Toast;
