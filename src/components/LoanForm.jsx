import { useState } from "react";
import { autoTitle, SIDES } from "../utils/loans";
import { formatMoney, normalizePerson, today, validateExpense } from "../utils/helpers";
import { inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import { currencyMark } from "../utils/currency";
import { t } from "../i18n";

// ➕✏️ Add a loan, or edit one. side = "lent" | "borrowed", people = names already used
// onSubmit gets { type, category, amount, date, dueDate, title }, ready to save as an entry
function LoanForm({ side, loan, people, onSubmit, onCancel }) {
  const type = SIDES[side].loan;
  const [form, setForm] = useState({
    person: loan?.person || "",
    amount: loan ? String(loan.amount) : "",
    date: loan?.date || today(),
    dueDate: loan?.dueDate || "",
    note: loan?.note || "",
  });
  const [error, setError] = useState("");
  const hasPayments = Boolean(loan?.payments.length); // the payments carry the name too, so it stays as it is

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const message = validateExpense({ type, title: "", amount: form.amount, date: form.date, category: form.person });
    if (message) return setError(t(message));
    const amount = Number(form.amount);
    if (loan && amount < loan.paid) return setError(t("{0} is already paid back, so the loan can't be less", formatMoney(loan.paid)));
    if (form.dueDate && form.dueDate < form.date) return setError(t("The due date can't be before the loan date"));
    const category = hasPayments ? loan.person : normalizePerson(form.person, people);
    onSubmit({ type, category, amount, date: form.date, dueDate: form.dueDate, title: form.note.trim() || autoTitle(type, category) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div>
        <label className={labelClass} htmlFor="loan-person">{side === "lent" ? t("Who did you lend to?") : t("Who did you borrow from?")}</label>
        <input id="loan-person" name="person" value={form.person} onChange={handleChange} disabled={hasPayments} maxLength={30} list="loan-names" autoComplete="off" placeholder={t("e.g. Ali, Uncle Rashid")} className={inputClass + " disabled:opacity-60"} />
        <datalist id="loan-names">
          {people.map((name) => <option key={name} value={name} />)}
        </datalist>
      </div>
      <div>
        <label className={labelClass} htmlFor="loan-amount">{t("Amount ({0})", currencyMark())}</label>
        <input id="loan-amount" name="amount" type="number" inputMode="numeric" min="1" value={form.amount} onChange={handleChange} placeholder="500" className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="loan-date">{t("Date")}</label>
          <input id="loan-date" name="date" type="date" value={form.date} onChange={handleChange} className={inputClass} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="loan-due">{t("Due date (optional)")}</label>
          <input id="loan-due" name="dueDate" type="date" value={form.dueDate} onChange={handleChange} className={inputClass} />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="loan-note">{t("Note")} {t("(optional)")}</label>
        <input id="loan-note" name="note" value={form.note} onChange={handleChange} maxLength={80} placeholder={t("e.g. For bike repair")} className={inputClass} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onCancel} className={secondaryButton + " flex-1"}>{t("Cancel")}</button>
        <button type="submit" className={primaryButton + " flex-1"}>{t("Save")}</button>
      </div>
    </form>
  );
}

export default LoanForm;
