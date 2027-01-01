import { useMemo, useRef, useState } from "react";
import { AmountField, DateButton, FieldError, FutureNote, NumberPad } from "./AmountPad";
import BottomSheet from "./BottomSheet";
import { categoriesFor, isLoan, normalizeCategory } from "../constants/categories";
import { autoTitle } from "../utils/loans";
import { formatMoney, getBalances, getLoanPeople, today, validateExpense } from "../utils/helpers";
import { round2 } from "../utils/round";
import { inputClass, labelClass, pillClass, primaryButton } from "../constants/styles";
import { t } from "../i18n";

const TITLES = {
  expense: t("I spent money"),
  income: t("I got income"),
  saving: t("Savings"),
  withdrawal: t("Savings"),
};
const SAVING_WAYS = { saving: t("Put in savings"), withdrawal: t("Take out") };
const QUESTIONS = { expense: t("What did you spend on?"), income: t("Where did it come from?"), saving: t("Saving for what?"), withdrawal: t("From which savings?") };
const EXAMPLES = { expense: t("e.g. Groceries, Bus fare"), income: t("e.g. October salary, Client payment"), saving: t("e.g. Monthly saving, Laptop fund"), withdrawal: t("e.g. Monthly saving, Laptop fund") };
const NEW_NAMES = { expense: t("e.g. Gym, Gifts, Rent"), income: t("e.g. Rent received, Tuition"), saving: t("e.g. Hajj, Wedding, Car"), withdrawal: t("e.g. Hajj, Wedding, Car") };

const isSaving = (type) => type === "saving" || type === "withdrawal";
const group = (type) => (isSaving(type) ? "savings" : type);

// ✍️ Write or change one personal entry: expense, income, savings, or money paid back on a loan (only to change it).
//   custom    the user's own category names: { expense: [...], income: [...], savings: [...] }
//   entries   all entries, to check what is in savings and what is owed
// Only the amount is needed. Without a note the category becomes the title
function MoneySheet({ type: firstType, editing, custom, entries, onSave, onClose }) {
  const [type, setType] = useState(firstType);
  const [form, setForm] = useState({
    amount: editing ? String(editing.amount) : "",
    category: editing?.category || categoriesFor(firstType)[0].name,
    newName: "", // typed after a tap on "Other"
    note: editing && editing.title !== editing.category && editing.title !== autoTitle(editing.type, editing.category) ? editing.title : "",
    date: editing?.date || today(),
  });
  const [errors, setErrors] = useState({}); // { amount, note, name }
  const [pad, setPad] = useState(true);
  const amountRef = useRef(null);
  const noteRef = useRef(null);
  const nameRef = useRef(null);
  const loan = isLoan(type);

  // what there is without the entry being changed, so its own amount counts as available
  const others = useMemo(() => entries.filter((e) => e.id !== editing?.id), [entries, editing]);
  const has = useMemo(() => getBalances(others), [others]);

  const amount = Number(form.amount);
  const valid = form.amount.trim() !== "" && amount > 0;
  const typing = { onFocus: () => setPad(false) }; // room for the phone's keyboard. A tap on the amount brings the pad back

  function change(name, value) {
    setErrors({});
    setForm((f) => ({ ...f, [name]: value }));
  }

  function changeType(next) {
    if (group(next) !== group(type)) change("category", categoriesFor(next)[0].name);
    setErrors({});
    setType(next);
  }

  function fail(field, text, ref) {
    setErrors({ [field]: text });
    ref.current.focus();
  }

  // The most that can be paid back or taken out, as a sentence when the amount is too big
  function tooMuch() {
    if (type === "withdrawal" && amount > has.savings) return t("You only have {0} in savings", formatMoney(has.savings));
    if (!loan) return "";
    const name = form.category;
    const person = getLoanPeople(others).find((p) => p.name.toLowerCase() === name.toLowerCase());
    const owed = (type === "repay" ? person?.youOwe : person?.owedToYou) || 0;
    if (amount <= owed) return "";
    if (type === "repay") return owed > 0 ? t("You only owe {0} {1}", name, formatMoney(owed)) : t("You don't owe {0} anything", name);
    return owed > 0 ? t("{0} only owes you {1}", name, formatMoney(owed)) : t("{0} doesn't owe you anything", name);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!valid) return fail("amount", t("Enter an amount greater than 0"), amountRef);
    const problem = tooMuch();
    if (problem) return fail("amount", problem, amountRef);

    const newName = form.newName.trim();
    const named = !loan && form.category === "Other" && newName !== "";
    const wrongName = named && validateExpense({ ...form, type, title: "-", customCategory: newName });
    if (wrongName) return fail("name", t(wrongName), nameRef);
    const category = named ? normalizeCategory(newName, type) : form.category;

    const title = form.note.trim() || (loan ? autoTitle(type, category) : category);
    const wrong = validateExpense({ ...form, type, title, category });
    if (wrong) return fail("note", t(wrong), noteRef);
    onSave({ type, title, amount, category, date: form.date });
  }

  const names = loan ? [] : [
    ...categoriesFor(type).filter((c) => c.name !== "Other").map((c) => ({ name: c.name, label: `${c.emoji} ${t(c.name)}` })),
    ...custom[group(type)].map((name) => ({ name, label: name })),
    { name: "Other", label: t("+ Other") },
  ];
  const cash = round2(has.current + (type === "income" || type === "withdrawal" ? amount : -amount));

  return (
    <BottomSheet title={editing ? t("Edit entry") : TITLES[type]} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        {editing && !loan && (
          <Pills value={group(type)} options={{ expense: t("Expense"), income: t("Income"), savings: t("Savings") }} onPick={(k) => k !== group(type) && changeType(k === "savings" ? "saving" : k)} />
        )}
        {isSaving(type) && <Pills value={type} options={SAVING_WAYS} onPick={changeType} />}

        <AmountField inputRef={amountRef} value={form.amount} onChange={(v) => change("amount", v)} onFocus={() => setPad(true)} error={errors.amount}>
          {errors.amount ? null : type === "withdrawal" ? (
            <Line>{valid && amount <= has.savings ? t("After this, {0} is left in savings.", formatMoney(has.savings - amount)) : t("Available in savings: {0}", formatMoney(has.savings))}</Line>
          ) : (
            !loan && valid && cash >= 0 && <Line>{t("After this, you have {0} in hand.", formatMoney(cash))}</Line>
          )}
        </AmountField>

        {loan ? (
          <p className="font-semibold">{type === "repay" ? t("You paid {0} back", form.category) : t("{0} paid you back", form.category)}</p>
        ) : (
          <div>
            <p className={labelClass}>{QUESTIONS[type]}</p>
            <div role="group" aria-label={QUESTIONS[type]} className="flex flex-wrap gap-2">
              {names.map(({ name, label }) => (
                <button key={name} type="button" aria-pressed={form.category === name} onClick={() => change("category", name)} className={pillClass(form.category === name) + " max-w-full truncate"}>{label}</button>
              ))}
            </div>
            {form.category === "Other" && (
              <>
                <input ref={nameRef} name="newName" value={form.newName} onChange={(e) => change("newName", e.target.value)} {...typing} maxLength={20} autoComplete="off" aria-label={t("Give it a name (optional)")} placeholder={NEW_NAMES[type]} className={inputClass + " mt-2 min-h-11"} />
                <FieldError text={errors.name} />
              </>
            )}
          </div>
        )}

        <div>
          <label className={labelClass}>
            {t("Note (optional)")}
            <input ref={noteRef} name="note" value={form.note} onChange={(e) => change("note", e.target.value)} {...typing} autoComplete="off" placeholder={EXAMPLES[type]} className={inputClass + " mt-1 min-h-11"} />
          </label>
          <FieldError text={errors.note} />
        </div>

        <div>
          <div className="flex"><DateButton value={form.date} onChange={(v) => change("date", v || today())} /></div>
          <FutureNote date={form.date} />
        </div>

        <NumberPad show={pad} amount={form.amount} onChange={(v) => change("amount", v)}>
          <button type="submit" className={primaryButton + " min-h-11 w-full text-base!"}>
            {editing ? t("Save changes") : valid ? t("Save {0}", formatMoney(amount)) : t("Save")}
          </button>
        </NumberPad>
      </form>
    </BottomSheet>
  );
}

const Line = ({ children }) => <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{children}</p>;

function Pills({ value, options, onPick }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(options).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onPick(key)} className={pillClass(value === key)}>{label}</button>
      ))}
    </div>
  );
}

export default MoneySheet;
