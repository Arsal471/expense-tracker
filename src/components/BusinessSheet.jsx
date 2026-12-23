import { useRef, useState } from "react";
import { AmountField, DateButton, FieldError, NumberPad } from "./AmountPad";
import { AttachmentPicker } from "./Attachment";
import BottomSheet from "./BottomSheet";
import { formatMoney, formatMonth, today } from "../utils/helpers";
import { PAYMENT_METHODS } from "../utils/khata";
import { inputClass, labelClass, pillClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

const NEW = "__new";
const SHOWN = 6; // categories to see before a tap on "More"
const TEXT = {
  in: { title: t("Cash came in"), question: t("Where did it come from?") },
  out: { title: t("Cash went out"), question: t("Where did it go?") },
  expense: { title: t("Shop cost"), question: t("What did you spend on?") },
};

// ✍️ Cash that came in ("in"), cash that went out ("out"), or money spent for the shop ("expense").
//   categories   names to pick from, the first one is picked already
//   cash         what is in the cashbook now, for "After this, ..." (only in / out)
// onSave gets { category, amount, date, note }, and for an expense also { method, receipt, repeat }
function BusinessSheet({ kind, categories, cash, onSave, onClose }) {
  const expense = kind === "expense";
  const [form, setForm] = useState({ amount: "", category: categories[0], newName: "", note: "", date: today(), method: "Cash", receipt: "", repeat: false });
  const [errors, setErrors] = useState({}); // { amount, name }
  const [all, setAll] = useState(false);
  const [pad, setPad] = useState(true);
  const amountRef = useRef(null);
  const nameRef = useRef(null);
  const typing = { onFocus: () => setPad(false) }; // room for the phone's keyboard. A tap on the amount brings the pad back

  const amount = Number(form.amount);
  const valid = form.amount.trim() !== "" && amount > 0;
  const after = cash + (kind === "in" ? amount : -amount);
  const names = all ? categories : categories.slice(0, SHOWN);

  function change(name, value) {
    setErrors({});
    setForm((f) => ({ ...f, [name]: value }));
  }

  function fail(field, text, ref) {
    setErrors({ [field]: text });
    ref.current.focus();
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!valid) return fail("amount", t("Enter an amount greater than 0"), amountRef);
    const category = form.category === NEW ? form.newName.trim() : form.category;
    if (!category) return fail("name", t("Type a category name"), nameRef);
    if (category.length > 25) return fail("name", t("Category must be 25 characters or less"), nameRef);
    const data = { category, amount, date: form.date, note: form.note.trim() };
    onSave(expense ? { ...data, method: form.method, receipt: form.repeat ? "" : form.receipt, repeat: form.repeat } : data);
  }

  return (
    <BottomSheet title={TEXT[kind].title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <AmountField inputRef={amountRef} value={form.amount} onChange={(v) => change("amount", v)} onFocus={() => setPad(true)} error={errors.amount}>
          {!expense && valid && <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{t("After this, the cash is {0}.", formatMoney(after))}</p>}
        </AmountField>

        <div>
          <p className={labelClass}>{TEXT[kind].question}</p>
          <div role="group" aria-label={TEXT[kind].question} className="flex flex-wrap gap-2">
            {names.map((name) => (
              <button key={name} type="button" aria-pressed={form.category === name} onClick={() => change("category", name)} className={pillClass(form.category === name) + " max-w-full truncate"}>{t(name)}</button>
            ))}
            {names.length < categories.length && <button type="button" onClick={() => setAll(true)} className={pillClass(false)}>{t("More")}...</button>}
            {expense && names.length === categories.length && <button type="button" aria-pressed={form.category === NEW} onClick={() => change("category", NEW)} className={pillClass(form.category === NEW)}>{t("+ New")}</button>}
          </div>
          {form.category === NEW && (
            <>
              <input ref={nameRef} name="newName" value={form.newName} onChange={(e) => change("newName", e.target.value)} {...typing} autoComplete="off" aria-label={t("Category name")} placeholder={t("Category name")} className={inputClass + " mt-2 min-h-11"} />
              <FieldError text={errors.name} />
            </>
          )}
        </div>

        <label className={labelClass}>
          {t("Note (optional)")}
          <input name="note" value={form.note} onChange={(e) => change("note", e.target.value)} {...typing} autoComplete="off" placeholder={expense ? t("e.g. December rent") : ""} className={inputClass + " mt-1 min-h-11"} />
        </label>

        {expense && (
          <label className={labelClass}>
            {t("How was it paid?")}
            <select name="method" value={form.method} onChange={(e) => change("method", e.target.value)} className={inputClass + " mt-1 min-h-11"}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <DateButton value={form.date} max={today()} onChange={(v) => change("date", v || today())} />
          {expense && !form.repeat && <AttachmentPicker compact value={form.receipt} onChange={(receipt) => change("receipt", receipt)} />}
        </div>

        {expense && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={form.repeat} onChange={(e) => change("repeat", e.target.checked)} className="h-5 w-5 shrink-0 accent-indigo-600" />
            <span>
              {t("Write it every month by itself")}
              <span className="block text-[13px] font-normal text-slate-500 dark:text-slate-400">
                {form.repeat ? t("On day {0} of every month, starting {1}.", repeatDay(form.date), formatMonth(form.date.slice(0, 7))) : t("Good for rent and salaries")}
              </span>
            </span>
          </label>
        )}

        <NumberPad show={pad} amount={form.amount} onChange={(v) => change("amount", v)}>
          <button type="submit" className={primaryButton + " min-h-11 w-full text-base!"}>{valid ? t("Save {0}", formatMoney(amount)) : t("Save")}</button>
        </NumberPad>
      </form>
    </BottomSheet>
  );
}

// Every month has a day 28, so a monthly cost is never written later than that
const repeatDay = (date) => Math.min(28, Number(date.slice(8, 10)));

export default BusinessSheet;
