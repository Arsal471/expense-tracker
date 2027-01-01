import { useState } from "react";
import BottomSheet from "./BottomSheet";
import { formatDate, formatMoney } from "../utils/helpers";
import { inputClass, labelClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

// ✏️ The only thing that can change in a saved khata entry: what it was for.
// The amount, date and direction stay as they were written, so both people can trust the record.
//   waits = the other person must accept the new text first      onSave(note)
function NoteSheet({ entry, name, words, waits, onSave, onClose }) {
  const [note, setNote] = useState((entry.change || entry).note || "");

  return (
    <BottomSheet title={t("Edit what it was for")} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(note.trim()); }} className="flex flex-col gap-3">
        <p className="flex flex-wrap justify-between gap-x-3 font-semibold">
          <span>{t(words[entry.type + "Say"])} · {formatDate(entry.date)}</span>
          <span className="tabular-nums">{formatMoney(entry.amount)}</span>
        </p>
        <label className={labelClass}>
          {t("What for? (optional)")}
          <input name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} data-first className={inputClass + " mt-1 min-h-11"} />
        </label>
        <p className="text-[13px] text-slate-600 dark:text-slate-300">
          {t("The amount and date cannot be changed.")} {waits && t("{0} has to accept the new text.", name)}
        </p>
        <button className={primaryButton + " min-h-11 w-full text-base!"}>{t("Save changes")}</button>
      </form>
    </BottomSheet>
  );
}

export default NoteSheet;
