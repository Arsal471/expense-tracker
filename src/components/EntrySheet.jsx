import { useRef, useState } from "react";
import { AmountField, DateButton, NumberPad, optionClass } from "./AmountPad";
import { AttachmentButton, AttachmentPicker } from "./Attachment";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { counts, PAYMENT_METHODS } from "../utils/khata";
import { formatMoney, today } from "../utils/helpers";
import { round2 } from "../utils/round";
import { inputClass, labelClass, pillClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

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
  const [pad, setPad] = useState(true); // the number pad makes room for the phone's keyboard while writing, a tap on the amount brings it back
  const amountRef = useRef(null);

  const amount = Number(form.amount);
  const valid = form.amount.trim() !== "" && !isNaN(amount) && amount > 0;
  const signed = (kind, n) => (kind === "gave" ? n : -n);
  // the balance once this is saved: a changed entry first takes back what it counted for
  const old = editing?.saved && counts(editing.saved) ? signed(editing.saved.type, editing.saved.amount) : 0;
  const after = round2(balance - old + signed(type, valid ? amount : 0));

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

        <AmountField inputRef={amountRef} value={form.amount} onChange={setAmount} onFocus={() => setPad(true)} error={error}>
          {valid && <After name={name} balance={after} waits={waits} />}
        </AmountField>

        <label className={labelClass}>
          {t("What for? (optional)")}
          <input name="note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} onFocus={() => setPad(false)} className={inputClass + " mt-1 min-h-11"} placeholder={type === words.methodOn ? t("e.g. partial payment") : t("e.g. 2 bags of rice")} />
        </label>

        {type === words.methodOn && (
          <label className={labelClass}>
            {t("How was it paid?")}
            <select name="method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className={inputClass + " mt-1 min-h-11"}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <DateButton value={form.date} max={today()} onChange={(v) => setForm({ ...form, date: v || today() })} />
          {form.attachmentId ? (
            <div className={optionClass + "justify-between!"}>
              <AttachmentButton uid={uid} id={form.attachmentId} shareId={editing?.shareId} />
              <button type="button" onClick={() => setForm({ ...form, attachmentId: "" })} className="min-h-11 text-rose-600 dark:text-rose-400">{t("Remove")}</button>
            </div>
          ) : (
            <AttachmentPicker compact value={form.receipt} onChange={(receipt) => setForm((f) => ({ ...f, receipt }))} />
          )}
        </div>

        <NumberPad show={pad} amount={form.amount} onChange={setAmount}>
          <button type="submit" className={primaryButton + " min-h-11 w-full text-base!"}>
            {editing ? t("Save changes") : valid ? t("Save {0}", formatMoney(amount)) : t("Save")}
          </button>
        </NumberPad>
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
