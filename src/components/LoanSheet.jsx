import { useRef, useState } from "react";
import { AmountField, DateButton, FieldError, FutureNote, NumberPad, QuickDates } from "./AmountPad";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { autoTitle, SIDES } from "../utils/loans";
import { formatMoney, normalizePerson, today, validateExpense } from "../utils/helpers";
import { round2 } from "../utils/round";
import { inputClass, labelClass, oweTint, pillClass, primaryButton, slimButton } from "../constants/styles";
import { t } from "../i18n";

const saveButton = primaryButton + " min-h-11 w-full text-base!";
const isAmount = (text) => text.trim() !== "" && Number(text) > 0;

// ➕✏️ Add a loan, or edit one. side = "lent" | "borrowed", people = names already in the app
// onDelete (only when editing) asks first and deletes the loan
// onSubmit gets { type, category, amount, date, dueDate, title }, ready to save as an entry
export function LoanSheet({ side, loan, people, onSubmit, onDelete, onClose }) {
  const type = SIDES[side].loan;
  const lent = side === "lent";
  const [form, setForm] = useState({
    person: loan?.person || "",
    amount: loan ? String(loan.amount) : "",
    date: loan?.date || today(),
    dueDate: loan?.dueDate || "",
    note: loan?.note || "",
  });
  const [errors, setErrors] = useState({}); // { amount, person, due }
  const [pad, setPad] = useState(true);
  const amountRef = useRef(null);
  const personRef = useRef(null);
  const hasPayments = Boolean(loan?.payments.length); // the payments carry the name too, so it stays as it is
  const typing = { onFocus: () => setPad(false) }; // room for the phone's keyboard. A tap on the amount brings the pad back

  function change(name, value) {
    setErrors({});
    setForm((f) => ({ ...f, [name]: value }));
  }

  function fail(field, text, ref) {
    setErrors({ [field]: text });
    ref?.current.focus();
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!isAmount(form.amount)) return fail("amount", t("Enter an amount greater than 0"), amountRef);
    const amount = Number(form.amount);
    if (loan && amount < loan.paid) return fail("amount", t("{0} is already paid back, so the loan can't be less", formatMoney(loan.paid)), amountRef);
    const message = validateExpense({ type, title: "", amount: form.amount, date: form.date, category: form.person });
    if (message) return fail("person", t(message), personRef);
    if (form.dueDate && form.dueDate < form.date) return fail("due", t("The due date can't be before the loan date"));
    const category = hasPayments ? loan.person : normalizePerson(form.person, people);
    onSubmit({ type, category, amount, date: form.date, dueDate: form.dueDate, title: form.note.trim() || autoTitle(type, category) });
  }

  return (
    <BottomSheet title={loan ? t("Edit loan") : lent ? t("I gave a loan") : t("I took a loan")} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <AmountField inputRef={amountRef} value={form.amount} onChange={(v) => change("amount", v)} onFocus={() => setPad(true)} error={errors.amount} />

        <div>
          <label className={labelClass}>
            {lent ? t("Who did you lend to?") : t("Who did you borrow from?")}
            <input ref={personRef} name="person" value={form.person} onChange={(e) => change("person", e.target.value)} {...typing} disabled={hasPayments} maxLength={30} autoComplete="off" placeholder={t("e.g. Ali")} className={inputClass + " mt-1 min-h-11 disabled:opacity-60"} />
          </label>
          <FieldError text={errors.person} />
          {!hasPayments && <KnownNames people={people} typed={form.person} onPick={(name) => change("person", name)} />}
        </div>

        <div>
          <p className={labelClass}>{lent ? t("When will they pay it back? (optional)") : t("When will you pay it back? (optional)")}</p>
          <QuickDates value={form.dueDate} onPick={(date) => change("dueDate", form.dueDate === date ? "" : date)} />
          <div className="mt-2 flex items-center gap-2">
            <DateButton value={form.dueDate} onChange={(v) => change("dueDate", v)} label={t("Due date (optional)")} empty={t("Choose a date")} />
            {form.dueDate && <button type="button" onClick={() => change("dueDate", "")} className="min-h-11 px-2 text-sm font-semibold text-rose-600 dark:text-rose-400">{t("Remove")}</button>}
          </div>
          <FieldError text={errors.due} />
        </div>

        <label className={labelClass}>
          {t("What for? (optional)")}
          <input name="note" value={form.note} onChange={(e) => change("note", e.target.value)} {...typing} maxLength={80} placeholder={t("e.g. For bike repair")} className={inputClass + " mt-1 min-h-11"} />
        </label>

        <div>
          <p className={labelClass}>{lent ? t("When did you give it?") : t("When did you take it?")}</p>
          <div className="flex"><DateButton value={form.date} onChange={(v) => change("date", v || today())} /></div>
          <FutureNote date={form.date} />
        </div>

        {loan && <button type="button" onClick={onDelete} className={slimButton + oweTint}><Icon name="trash" /> {t("Delete loan")}</button>}

        <NumberPad show={pad} amount={form.amount} onChange={(v) => change("amount", v)}>
          <button type="submit" className={saveButton}>{loan ? t("Save changes") : isAmount(form.amount) ? t("Save {0}", formatMoney(Number(form.amount))) : t("Save")}</button>
        </NumberPad>
      </form>
    </BottomSheet>
  );
}

// 👥 Names that are in the app already: a tap fills the name. Typing makes the list shorter
function KnownNames({ people, typed, onPick }) {
  const text = typed.trim().toLowerCase();
  const picked = people.some((name) => name.toLowerCase() === text);
  const names = picked ? people : people.filter((name) => name.toLowerCase().includes(text));
  if (names.length === 0) return null;
  return (
    <div role="group" aria-label={t("Names you already have")} className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 sm:max-h-28 sm:flex-wrap">
      {names.map((name) => {
        const on = name.toLowerCase() === text;
        return <button key={name} type="button" aria-pressed={on} onClick={() => onPick(name)} className={pillClass(on) + " max-w-60 shrink-0 truncate"}>{name}</button>;
      })}
    </div>
  );
}

// 💵 Money paid back. The amount starts at everything that is left; type less for a part payment.
// onSubmit gets { amount, date }
export function PaySheet({ side, loan, onSubmit, onClose }) {
  const [amount, setAmount] = useState(String(loan.left));
  const [touched, setTouched] = useState(false);
  const [date, setDate] = useState(today());
  const [error, setError] = useState("");
  const amountRef = useRef(null);
  const left = round2(loan.left - Number(amount));

  function change(value) {
    setError("");
    setTouched(true);
    setAmount(value);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const n = Number(amount);
    const problem = !isAmount(amount) ? t("Enter an amount greater than 0") : n > loan.left ? t("Only {0} is left on this loan", formatMoney(loan.left)) : "";
    if (!problem) return onSubmit({ amount: n, date });
    setError(problem);
    amountRef.current.focus();
  }

  return (
    <BottomSheet title={side === "lent" ? t("{0} paid you back", loan.person) : t("You paid {0} back", loan.person)} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <AmountField inputRef={amountRef} value={amount} onChange={change} onFocus={(e) => !touched && e.target.select()} error={error}>
          {isAmount(amount) && left >= 0 && (
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{left > 0 ? t("After this, {0} is left.", formatMoney(left)) : t("This is all of it. The loan will be settled.")}</p>
          )}
        </AmountField>
        <div className="grid grid-cols-2 gap-2.5">
          <DateButton value={date} onChange={(v) => setDate(v || today())} />
          <button type="button" onClick={() => { change(String(loan.left)); setTouched(false); }} className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold dark:border-slate-700">{t("All: {0}", formatMoney(loan.left))}</button>
        </div>
        <FutureNote date={date} />
        <NumberPad show amount={amount} fresh={!touched} onChange={change}>
          <button type="submit" className={saveButton}>{isAmount(amount) ? t("Save {0}", formatMoney(Number(amount))) : t("Save")}</button>
        </NumberPad>
      </form>
    </BottomSheet>
  );
}
