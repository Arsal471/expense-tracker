import { useEffect, useRef } from "react";
import { iconButton } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

// 🗂️ A panel that comes up from the bottom of the phone (in the middle on a computer).
// The phone's Back button, Esc, the ✕ and a tap outside all close it
function BottomSheet({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    (el.querySelector("[data-first]") || el).focus(); // else the ✕ would have it
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={title}
      onCancel={(e) => { if (e.target !== dialog.current) return; e.preventDefault(); onClose(); }}
      onClose={() => !dialog.current?.open && onClose()} // the phone may close it without asking
      onClick={(e) => e.target === dialog.current && onClose()}
      className="sheet outline-none! mx-auto mt-auto mb-0 max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-0 text-inherit backdrop:bg-black/40 sm:mb-auto sm:rounded-3xl dark:bg-slate-900"
    >
      <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-xl font-bold break-words">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2.5"}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export default BottomSheet;
