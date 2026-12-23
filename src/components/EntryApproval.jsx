import { useState } from "react";
import Badge from "./Badge";
import { useSharedKhata } from "../hooks/useSharedKhata";
import { formatDate, formatMoney, formatTime } from "../utils/helpers";
import { PARTY } from "../utils/khata";
import { inputClass } from "../constants/styles";
import { ask } from "../utils/ask";
import { t } from "../i18n";

const smallButton = "min-h-11 rounded-xl px-4 text-sm font-semibold transition ";
const linkButton = "min-h-11 text-sm font-semibold underline";

// 🤝 Under an entry of a shared khata: what is waiting, the Accept / Reject buttons, and who changed what.
// name = the other person, words = PARTY[kind], badge = false where the row already shows it
export function EntryApproval({ entry, name, words = PARTY.customer, badge = true }) {
  const { approval, change, removing, mine, reason } = entry;
  const waiting = approval === "pending";
  const rejected = approval === "rejected";

  return (
    <div className="mt-1 text-sm">
      {badge && approval === "accepted" && <Badge status="accepted" />}
      {(waiting || rejected) && (
        <div className={"rounded-xl px-3 py-2 " + (waiting ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-100" : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300")}>
          <p className="mb-1 flex flex-wrap items-center gap-2 font-semibold">
            {badge && <Badge status={approval} />}
            {waiting && (mine ? t("Waiting for {0}", name) : t("Waiting for you"))}
          </p>
          {removing && <p>{mine ? t("You want to delete this entry.") : t("{0} wants to delete this entry.", name)}</p>}
          {change && <Change from={entry} to={change} words={words} />}
          {rejected && reason && <p dir="auto" className="break-words">{t("Reason: {0}", reason)}</p>}
          <p className="text-[13px] opacity-80">
            {!entry.counted ? t("Not counted in the balance.") : waiting ? t("Until it is accepted, the old entry stays in the balance.") : t("The old entry stays in the balance.")}
          </p>
          {entry.needsMe && <Answer entry={entry} />}
          {mine && (waiting || rejected) && <TakeBack entry={entry} />}
        </div>
      )}
      {entry.history.length > 1 && <History entry={entry} name={name} words={words} />}
    </div>
  );
}

// Accept, or reject with an optional reason
export function Answer({ entry }) {
  const { accept, reject } = useSharedKhata();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  if (rejecting) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); reject(entry, reason.trim()); }} className="mt-2 space-y-2">
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={inputClass} placeholder={t("Why? (optional)")} aria-label={t("Why? (optional)")} autoFocus />
        <div className="flex gap-2">
          <button className={smallButton + "bg-rose-600 text-white hover:bg-rose-700"}>{t("Reject")}</button>
          <button type="button" onClick={() => setRejecting(false)} className={linkButton + " px-2"}>{t("Cancel")}</button>
        </div>
      </form>
    );
  }
  return (
    <div className="mt-2 flex gap-2">
      <button onClick={() => accept(entry)} className={smallButton + "bg-indigo-600 text-white hover:bg-indigo-700"}>{t("Accept")}</button>
      <button onClick={() => setRejecting(true)} className={smallButton + "bg-white text-rose-700 hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-300"}>{t("Reject")}</button>
    </div>
  );
}

function TakeBack({ entry }) {
  const { withdraw } = useSharedKhata();
  async function handleClick() {
    if (!entry.counted && !(await ask({ text: t("Delete this entry of {0}?", formatMoney(entry.amount)), detail: entry.note }))) return;
    withdraw(entry);
  }
  return <button onClick={handleClick} className={linkButton}>{entry.counted ? t("Keep the old entry") : t("Remove this entry")}</button>;
}

// Only the fields that are different
function Change({ from, to, words }) {
  const show = { type: (v) => t(v === "gave" ? words.gaveNote : words.gotNote), amount: formatMoney, date: formatDate, method: (v) => t(v) || "-", note: (v) => v || "-" };
  const changed = Object.keys(show).filter((key) => from[key] !== to[key]);
  return (
    <ul>
      {changed.map((key) => (
        <li key={key} className="break-words"><s className="opacity-70">{show[key](from[key])}</s> <span aria-hidden="true">→</span> <b>{show[key](to[key])}</b></li>
      ))}
      {from.attachmentId !== to.attachmentId && <li>{t("The photo is different.")}</li>}
    </ul>
  );
}

const STEP = {
  add: "added {0}", edit: "changed it to {0}", remove: "asked to delete it", accept: "accepted", reject: "rejected", withdraw: "took it back",
};

function History({ entry, name, words }) {
  return (
    <details>
      <summary className="min-h-9 cursor-pointer content-center text-[13px] text-slate-500 dark:text-slate-400">{t("Changes ({0})", entry.history.length)}</summary>
      <ol className="space-y-1 pb-2 text-[13px] text-slate-600 dark:text-slate-300">
        {entry.history.map((h, i) => (
          <li key={i} className="break-words">
            <b>{h.mine ? t("You") : name}</b>{" "}
            {t(STEP[h.action], h.values ? `${formatMoney(h.values.amount)} (${t(h.values.type === "gave" ? words.gaveNote : words.gotNote)}${h.values.note ? t(", ") + h.values.note : ""})` : "")}
            {h.reason ? `: ${h.reason}` : ""}
            <span className="text-slate-500 dark:text-slate-400"> · {formatTime(h.at)}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

export default EntryApproval;
