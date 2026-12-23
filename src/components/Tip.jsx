import { useState } from "react";
import { markTipSeen, tipSeen } from "../utils/tips";
import { t } from "../i18n";

// 💡 A small tip the first time someone is on a page. "Got it" hides it for good
function Tip({ id, className = "", children }) {
  const [shown, setShown] = useState(() => !tipSeen(id));
  if (!shown) return null;

  function hide() {
    markTipSeen(id);
    setShown(false);
  }

  return (
    <div role="note" className={"flex items-center gap-2 rounded-2xl bg-indigo-100 py-1.5 ps-4 pe-1.5 text-indigo-900 dark:bg-slate-800 dark:text-slate-100 " + className}>
      <p className="min-w-0 flex-1 text-sm">{children}</p>
      <button onClick={hide} className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-bold text-indigo-700 hover:bg-indigo-200 dark:text-indigo-200 dark:hover:bg-slate-700">{t("Got it")}</button>
    </div>
  );
}

export default Tip;
