import { useState } from "react";
import Badge from "./Badge";
import Icon from "./Icon";
import Meter from "./Meter";
import { SelectBox } from "./SelectBar";
import { daysLate, formatDate, formatDayMonth, formatMoney } from "../utils/helpers";
import { cardClass, iconButton, secondaryButton } from "../constants/styles";
import { t } from "../i18n";

const action = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ";
const grey = "text-slate-500 dark:text-slate-400";

// 🤝 One loan: who, how much is left, when it is due, and the button to write a payment.
// "Details" opens the rest: the note, the payments, Edit and Delete
function LoanCard({ side, loan, selection, startOpen, onPay, onEdit, onDelete, onDeletePayment }) {
  const [open, setOpen] = useState(startOpen);
  const lent = side === "lent";
  const late = loan.dueDate && !loan.settled ? daysLate(loan.dueDate) : 0;
  const color = loan.settled ? "" : lent ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";

  return (
    <li id={"item-" + loan.id} className={cardClass + " relative px-3.5 py-3"}>
      <div className="flex items-start gap-3">
        <SelectBox selection={selection} id={loan.id} label={loan.person + " " + formatMoney(loan.amount)} />
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">
          {loan.person[0]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{loan.person}</p>
          {loan.settled ? (
            <p className={"mt-0.5 flex flex-wrap items-center gap-2 text-[13px] " + grey}><Badge status="settled" /> {formatDate(loan.settledOn)}</p>
          ) : loan.dueDate ? (
            <p className={"text-[13px] " + (late > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : grey)}>
              {late > 0 ? t("{0}, was due {1}", late === 1 ? t("1 day late") : t("{0} days late", late), formatDayMonth(loan.dueDate)) : late === 0 ? t("Due today") : t("Due {0}", formatDate(loan.dueDate))}
            </p>
          ) : (
            <p className={"text-[13px] " + grey}>{t("Since {0}", formatDate(loan.date))}</p>
          )}
        </div>
        <div className="shrink-0 text-end">
          <p className={"text-[17px] font-bold whitespace-nowrap tabular-nums " + color}>{formatMoney(loan.settled ? loan.amount : loan.left)}</p>
          {!loan.settled && <p className={"text-[13px] font-semibold " + color}>{lent ? t("owes you") : t("you owe")}</p>}
        </div>
      </div>

      {!loan.settled && loan.paid > 0 && (
        <div className="mt-3">
          <Meter value={loan.paid} max={loan.amount} label={t("Paid back")} />
          <p className={"mt-1 text-[13px] " + grey}>{t("{0} of {1} is paid back", formatMoney(loan.paid), formatMoney(loan.amount))}</p>
        </div>
      )}

      {!selection.on && (
        <>
          <div className="mt-3 flex items-center gap-2">
            {!loan.settled && <button onClick={() => onPay(loan)} className={secondaryButton}><Icon name="check" /> {lent ? t("Got money back") : t("I paid back")}</button>}
            <button onClick={() => setOpen(!open)} aria-expanded={open} className={action + "ms-auto text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800"}>
              {t("Details")} <Icon name="chevron" className={open ? "rotate-180" : ""} />
            </button>
          </div>

          {open && (
            <div className="mt-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="text-sm">{lent ? t("You gave {0} on {1}", formatMoney(loan.amount), formatDate(loan.date)) : t("You took {0} on {1}", formatMoney(loan.amount), formatDate(loan.date))}</p>
              {loan.note && <p className="mt-1 text-sm break-words">{loan.note}</p>}
              {loan.payments.length > 0 && (
                <>
                  <p className="mt-3 text-sm font-semibold">{t("Paid back")}</p>
                  <ul>
                    {loan.payments.map((p) => (
                      <li key={p.entry.id} className="flex items-center gap-2 text-sm">
                        <span className="flex-1">{formatDate(p.entry.date)}</span>
                        <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
                        <button onClick={() => onDeletePayment(p.entry)} aria-label={t("Delete payment")} title={t("Delete payment")} className={iconButton + " text-lg"}><Icon name="trash" /></button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => onEdit(loan)} className={action + "bg-slate-100 dark:bg-slate-800"}><Icon name="edit" /> {t("Edit")}</button>
                <button onClick={() => onDelete(loan)} className={action + "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"}><Icon name="trash" /> {t("Delete")}</button>
              </div>
            </div>
          )}
        </>
      )}
    </li>
  );
}

export default LoanCard;
