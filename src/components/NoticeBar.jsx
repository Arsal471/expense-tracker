import { useSyncExternalStore } from "react";
import { closeNotice, getNotice, runNoticeAction, subscribeNotice } from "../utils/notice";
import Icon from "./Icon";
import { t } from "../i18n";

const actionClass = "min-h-11 shrink-0 content-center rounded-xl px-3 text-sm font-bold text-amber-300 hover:bg-white/10";

const TONE = { success: ["check", "bg-emerald-600"], error: ["alert", "bg-rose-600"] };

// 💬 Shows the message from utils/notice.js, above the phone menu
function NoticeBar() {
  const notice = useSyncExternalStore(subscribeNotice, getNotice);
  const [icon, color] = TONE[notice?.tone] || [];
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md sm:bottom-6">
      {notice && (
        <div key={notice.key} className="flex flex-wrap items-center gap-1 rounded-2xl bg-slate-900 py-1.5 pe-1 ps-4 text-white shadow-lg dark:bg-slate-700">
          {icon && <span className={"me-2 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm " + color}><Icon name={icon} /></span>}
          <p className="min-w-0 flex-1 text-sm">{notice.text}</p>
          <button onClick={closeNotice} aria-label={t("Close message")} className={"grid h-11 w-9 shrink-0 place-items-center text-slate-300 " + (notice.actions.length > 1 ? "" : "order-last")}><Icon name="close" /></button>
          {notice.actions.length > 0 && (
            // one action fits beside the text, more get their own line
            <div className={"flex justify-end " + (notice.actions.length > 1 ? "w-full" : "")}>
              {notice.actions.map((action) =>
                action.href ? (
                  <a key={action.label} href={action.href} target={action.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={() => runNoticeAction(action)} className={actionClass}>{action.label}</a>
                ) : (
                  <button key={action.label} onClick={() => runNoticeAction(action)} className={actionClass}>{action.label}</button>
                ),
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default NoticeBar;
