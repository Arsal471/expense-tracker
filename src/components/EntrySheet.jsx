import { useRef, useState } from "react";
import { AttachmentButton, AttachmentPicker } from "./Attachment";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { counts, PAYMENT_METHODS } from "../utils/khata";
import { formatDate, formatMoney, today } from "../utils/helpers";
import { currencyMark } from "../utils/currency";
import { inputClass, labelClass, pillClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];
const optionClass = "relative flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold dark:border-slate-700 ";

// The amount after one tap on the number pad
function press(amount, key) {
  if (key === "back") return amount.slice(0, -1);
  if (key === "." && amount.includes(".")) return amount;
  const next = amount === "0" && key !== "." ? key : (amount || (key === "." ? "0" : "")) + key;
  return /^\d{1,10}(\.\d{0,2})?$/.test(next) ? next : amount;
}

// ✍️ Write or change one entry. Only the amount is needed; everything else has a good first value.
//   type      "gave" | "got"           words = PARTY[kind]
//   editing   the entry being changed, or null
//   balance   what is owed now         waits = the other person must accept it first
//   onSave(type, form) with form = { amount (number), date, note, method, receipt, attachmentId }
function EntrySheet({ uid, name, words, type: firstType, editing, balance, waits, onSave, onClose }) {
  const [type, setType] = useState(firstType);
  const [form, setForm] = useState({
    amount: editing ? String(editing.amount) : "",
    date: editing?.date || today(),
    note: editing?.note || "",
    method: editing?.method || "Cash",
    receipt: "",
    attachmentId: editing?.attachmentId || "", // photo already saved with this entry
  });
  const [error, setError] = useState("");
  const [pad, setPad] = useState(true); // the number pad makes room for the phone's keyboard while writing
  const amountRef = useRef(null);

  const amount = Number(form.amount);
  const valid = form.amount.trim() !== "" && !isNaN(amount) && amount > 0;
  const signed = (kind, n) => (kind === "gave" ? n : -n);
  // the balance once this is saved: a changed entry first takes back what it counted for
  const old = editing?.saved && counts(editing.saved) ? signed(editing.saved.type, editing.saved.amount) : 0;
  const after = balance - old + signed(type, valid ? amount : 0);

  function setAmount(value) {
    setError("");
    setForm((f) => ({ ...f, amount: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!valid) {
      setPad(true);
      amountRef.current.focus();
      return setError(t("Enter an amount greater than 0"));
    }
    onSave(type, { ...form, amount, date: form.date || today(), note: form.note.trim() });
  }

  const title = editing ? t("Edit entry") : t(type === "gave" ? words.gaveTo : words.gotFrom, name);

  return (
    <BottomSheet title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        {editing && (
          <div className="flex gap-2">
            {["gave", "got"].map((k) => (
              <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={pillClass(type === k)}>
                <Icon name={k === "gave" ? "up" : "down"} /> {t(words[k + "Say"])}
              </button>
            ))}
          </div>
        )}

        <div>
          <label className="block rounded-2xl border-2 border-indigo-600 px-4 py-2.5 dark:border-indigo-400">
            <span className="block text-sm text-slate-500 dark:text-slate-400">{t("How much?")}</span>
            <span dir="ltr" className="flex items-baseline gap-2 text-[28px] font-extrabold tracking-tight">
              {currencyMark()}
              {/* inputMode none: our own number pad is there, so the phone's keyboard stays away */}
              <input ref={amountRef} name="amount" inputMode="none" autoComplete="off" value={form.amount} onChange={(e) => setAmount(e.target.value)} onFocus={() => setPad(true)} placeholder="0" className="w-full min-w-0 bg-transparent outline-none! placeholder:text-slate-400 dark:placeholder:text-slate-500" data-first />
            </span>
          </label>
          {error && <p role="alert" className="mt-1 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          {valid && <After name={name} balance={after} waits={waits} />}
        </div>

        <label className={labelClass}>
          {t("What for? (optional)")}
          <input name="note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} onFocus={() => setPad(false)} onBlur={() => setPad(true)} className={inputClass + " mt-1 min-h-12"} placeholder={type === words.methodOn ? t("e.g. partial payment") : t("e.g. 2 bags of rice")} />
        </label>

        {type === words.methodOn && (
          <label className={labelClass}>
            {t("How was it paid?")}
            <select name="method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className={inputClass + " mt-1 min-h-12"}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className={optionClass + "focus-within:ring-2 focus-within:ring-indigo-500"}>
            <Icon name="calendar" className="text-lg" />
            {form.date === today() ? t("Today") : formatDate(form.date)}
            <input name="date" type="date" value={form.date} max={today()} aria-label={t("Date")} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => setForm({ ...form, date: e.target.value || today() })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
          {form.attachmentId ? (
            <div className={optionClass + "justify-between!"}>
              <AttachmentButton uid={uid} id={form.attachmentId} shareId={editing?.shareId} />
              <button type="button" onClick={() => setForm({ ...form, attachmentId: "" })} className="min-h-11 text-rose-600 dark:text-rose-400">{t("Remove")}</button>
            </div>
          ) : (
            <AttachmentPicker compact value={form.receipt} onChange={(receipt) => setForm((f) => ({ ...f, receipt }))} />
          )}
        </div>

        {/* stays in sight on a short phone, the fields above scroll */}
        <div className="sticky bottom-0 -mx-5 -mb-2 bg-white px-5 pt-1 pb-2 dark:bg-slate-900">
          {pad && (
            <div dir="ltr" className="mb-3 grid grid-cols-3 gap-2 sm:hidden">
              {KEYS.map((key) => (
                // preventDefault: the amount keeps the cursor
                <button key={key} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => setAmount(press(form.amount, key))} aria-label={key === "back" ? t("Delete the last number") : undefined} className="grid h-12 place-items-center rounded-xl bg-slate-100 text-xl font-bold transition active:bg-indigo-200 dark:bg-slate-800 dark:active:bg-slate-700">
                  {key === "back" ? <Icon name="backspace" /> : key}
                </button>
              ))}
            </div>
          )}
          <button type="submit" className={primaryButton + " min-h-13 w-full text-base!"}>
            {editing ? t("Save changes") : valid ? t("Save {0}", formatMoney(amount)) : t("Save")}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}

function After({ name, balance, waits }) {
  const money = <b className={balance > 0 ? "text-emerald-600 dark:text-emerald-400" : balance < 0 ? "text-rose-600 dark:text-rose-400" : ""}>{formatMoney(Math.abs(balance))}</b>;
  const text = balance > 0 ? t("After this, {0} owes you", name) : balance < 0 ? t("After this, you owe {0}", name) : t("After this, all is settled");
  return (
    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
      {text} {balance !== 0 && money}
      {waits && <span className="block text-[13px]">{t("It counts after {0} accepts it.", name)}</span>}
    </p>
  );
}

export default EntrySheet;
