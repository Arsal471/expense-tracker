import { useEffect, useRef, useSyncExternalStore } from "react";
import { answerAsk, getAsk, subscribeAsk } from "../utils/ask";
import { secondaryButton } from "../constants/styles";
import { t } from "../i18n";

// ❓ Shows the question from utils/ask.js. Back, Esc and a tap outside all mean "no"
function ConfirmDialog() {
  const question = useSyncExternalStore(subscribeAsk, getAsk);
  return question && <Dialog question={question} />;
}

function Dialog({ question }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="ask-text"
      onCancel={(e) => { e.preventDefault(); answerAsk(false); }}
      onClick={(e) => e.target === dialog.current && answerAsk(false)}
      className="m-auto w-[min(24rem,90vw)] rounded-2xl bg-white p-0 text-inherit backdrop:bg-black/60 dark:bg-slate-900"
    >
      <div className="p-5">
        <p id="ask-text" className="text-lg font-bold break-words">{question.text}</p>
        {question.detail && <p dir="auto" className="mt-2 text-sm break-words text-slate-600 dark:text-slate-300">{question.detail}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button autoFocus onClick={() => answerAsk(false)} className={secondaryButton + " min-h-12"}>{t("Cancel")}</button>
          <button onClick={() => answerAsk(true)} className="min-h-12 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700">{question.yes || t("Delete")}</button>
        </div>
      </div>
    </dialog>
  );
}

export default ConfirmDialog;
