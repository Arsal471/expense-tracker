import { useState } from "react";
import Badge from "./Badge";
import Icon from "./Icon";
import LoanForm from "./LoanForm";
import Meter from "./Meter";
import { formatDate, formatDayMonth, formatMoney, today } from "../utils/helpers";
import { SelectBox } from "./SelectBar";
import { cardClass, iconButton, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import { currencyMark } from "../utils/currency";
import { t } from "../i18n";

// 🤝 One loan: what is left, its payments, and the buttons to pay back / edit / delete
function LoanCard({ side, loan, people, selection, onPay, onEdit, onDelete, onDeletePayment }) {
  const [mode, setMode] = useState(null); // null | "pay" | "edit"
  const late = !loan.settled && loan.dueDate && loan.dueDate < today();
  const close = () => setMode(null);

  if (mode === "edit" && !selection.on) {
    return (
      <li className={cardClass}>
        <LoanForm side={side} loan={loan} people={people} onCancel={close} onSubmit={(data) => { onEdit(loan, data); close(); }} />
      </li>
    );
  }

  return (
    <li id={"item-" + loan.id} className={cardClass + " relative"}>
      <div className="flex items-start gap-3">
        <SelectBox selection={selection} id={loan.id} label={loan.person + " " + formatMoney(loan.amount)} />
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">
          {loan.person[0]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{loan.person}</p>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">{formatDate(loan.date)}</p>
          {loan.dueDate && !loan.settled && (
            <p className={"text-[13px] " + (late ? "font-semibold text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
              {late ? t("Overdue since {0}", formatDayMonth(loan.dueDate)) : loan.dueDate === today() ? t("Due today") : t("Due {0}", formatDate(loan.dueDate))}
            </p>
          )}
          {loan.settled && <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400"><Badge status="settled" /> {formatDate(loan.settledOn)}</p>}
        </div>
        <div className="text-end">
          <p className="text-lg leading-tight font-bold whitespace-nowrap">{formatMoney(loan.settled ? loan.amount : loan.left)}</p>
          {!loan.settled && <p className="text-[13px] text-slate-500 dark:text-slate-400">{loan.paid > 0 ? t("left of {0}", formatMoney(loan.amount)) : side === "lent" ? t("to get") : t("to give")}</p>}
        </div>
      </div>

      {loan.note && <p className="mt-2 text-sm break-words">{loan.note}</p>}
      {!loan.settled && loan.paid > 0 && (
        <div className="mt-3"><Meter value={loan.paid} max={loan.amount} label={t("Paid back")} /></div>
      )}

      {loan.payments.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-[13px] font-medium text-slate-500 dark:text-slate-400">
            {t("Paid back: {0}", formatMoney(loan.paid))}
          </summary>
          <ul className="mt-1">
            {loan.payments.map((p) => (
              <li key={p.entry.id} className="flex items-center gap-2 border-t border-slate-200 dark:border-slate-800">
                <span className="flex-1">{formatDate(p.entry.date)}</span>
                <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
                <button onClick={() => onDeletePayment(p.entry)} aria-label={t("Delete payment")} title={t("Delete payment")} className={iconButton + " text-lg"}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {selection.on ? null : mode === "pay" ? (
        <PayForm loan={loan} onCancel={close} onSubmit={(data) => { onPay(loan, data); close(); }} />
      ) : (
        <div className="mt-3 flex items-center gap-1">
          {!loan.settled && (
            <button onClick={() => setMode("pay")} className={secondaryButton}>
              {side === "lent" ? t("Got money back") : t("I paid back")}
            </button>
          )}
          <button onClick={() => setMode("edit")} aria-label={t("Edit")} title={t("Edit")} className={iconButton + " ms-auto text-lg"}><Icon name="edit" /></button>
          <button onClick={() => onDelete(loan)} aria-label={t("Delete")} title={t("Delete")} className={iconButton + " text-lg"}><Icon name="trash" /></button>
        </div>
      )}
    </li>
  );
}

// Amount starts at everything that is left; type less for a part payment
function PayForm({ loan, onSubmit, onCancel }) {
  const [amount, setAmount] = useState(String(loan.left));
  const [date, setDate] = useState(today());
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const n = Number(amount);
    if (amount === "" || isNaN(n) || n <= 0) return setError(t("Enter an amount greater than 0"));
    if (n > loan.left) return setError(t("Only {0} is left on this loan", formatMoney(loan.left)));
    if (!date) return setError(t("Please pick a date"));
    onSubmit({ amount: n, date });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass + " min-w-0"}>
          {t("Amount ({0})", currencyMark())}
          <input type="number" inputMode="numeric" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass + " mt-1"} />
        </label>
        <label className={labelClass + " min-w-0"}>
          {t("Date")}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass + " mt-1"} />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton + " flex-1"}>{t("Cancel")}</button>
        <button type="submit" className={primaryButton + " flex-1"}>{t("Save")}</button>
      </div>
    </form>
  );
}

export default LoanCard;
