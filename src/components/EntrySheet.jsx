import { useRef, useState } from "react";
import { AmountField, DateButton, NumberPad } from "./AmountPad";
import { AttachmentPicker } from "./Attachment";
import BottomSheet from "./BottomSheet";
import { PAYMENT_METHODS } from "../utils/khata";
import { formatMoney, today } from "../utils/helpers";
import { round2 } from "../utils/round";
import { inputClass, labelClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

// ✍️ Write a new entry. Once saved, only its note can change (NoteSheet). Only the amount is needed; everything else has a good first value.
//   type      "gave" | "got"           words = PARTY[kind]
//   balance   what is owed now         waits = the other person must accept it first
//   onSave(type, form) with form = { amount (number), date, note, method, receipt }
function EntrySheet({ name, words, type, balance, waits, onSave, onClose }) {
  const [form, setForm] = useState({
    amount: "",
    date: today(),
    note: "",
    method: "Cash",
    receipt: "",
  });
  const [error, setError] = useState("");
  const [pad, setPad] = useState(true); // the number pad makes room for the phone's keyboard while writing, a tap on the amount brings it back
  const amountRef = useRef(null);

  const amount = Number(form.amount);
  const valid = form.amount.trim() !== "" && !isNaN(amount) && amount > 0;
  const after = round2(balance + (valid ? (type === "gave" ? amount : -amount) : 0)); // once this is saved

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

  const title = t(type === "gave" ? words.gaveTo : words.gotFrom, name);

  return (
    <BottomSheet title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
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
          <AttachmentPicker compact value={form.receipt} onChange={(receipt) => setForm((f) => ({ ...f, receipt }))} />
        </div>

        <NumberPad show={pad} amount={form.amount} onChange={setAmount}>
          <button type="submit" className={primaryButton + " min-h-11 w-full text-base!"}>
            {valid ? t("Save {0}", formatMoney(amount)) : t("Save")}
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
