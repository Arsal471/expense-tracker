import { useSyncExternalStore } from "react";
import { closeNotice, getNotice, runNoticeAction, subscribeNotice } from "../utils/notice";
import Icon from "./Icon";
import { t } from "../i18n";

const actionClass = "min-h-11 shrink-0 content-center rounded-xl px-3 text-sm font-bold text-amber-300 hover:bg-white/10";

// 💬 Shows the message from utils/notice.js, above the phone menu
function NoticeBar() {
  const notice = useSyncExternalStore(subscribeNotice, getNotice);
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md sm:bottom-6">
      {notice && (
        <div key={notice.key} className="flex items-center gap-1 rounded-2xl bg-slate-900 py-1.5 pe-1 ps-4 text-white shadow-lg dark:bg-slate-700">
          <p className="min-w-0 flex-1 text-sm">{notice.text}</p>
          {notice.actions.map((action) =>
            action.href ? (
              <a key={action.label} href={action.href} target={action.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={() => runNoticeAction(action)} className={actionClass}>{action.label}</a>
            ) : (
              <button key={action.label} onClick={() => runNoticeAction(action)} className={actionClass}>{action.label}</button>
            ),
          )}
          <button onClick={closeNotice} aria-label={t("Close message")} className="grid h-11 w-9 shrink-0 place-items-center text-slate-300"><Icon name="close" /></button>
        </div>
      )}
    </div>
  );
}

export default NoticeBar;
