import Badge from "./Badge";
import Icon from "./Icon";
import Meter from "./Meter";
import { SelectBox } from "./SelectBar";
import { daysLate, formatDate, formatDayMonth, formatMoney } from "../utils/helpers";
import { iconButton, personTint, slimButton } from "../constants/styles";
import { t } from "../i18n";

const grey = "text-slate-500 dark:text-slate-400";
const red = "font-semibold text-rose-600 dark:text-rose-400";

// 🤝 One line for one person: the name and everything that is open with them. A tap opens their loans.
//   loans = the loans of this person (all open, or all settled). While choosing rows it is one loan
function LoanPerson({ side, loans, selection, open, onToggle, onPay, onEdit, onDeletePayment }) {
  const [first] = loans;
  const lent = side === "lent";
  const { settled } = first;
  const total = loans.reduce((sum, l) => sum + (settled ? l.amount : l.left), 0);
  const color = settled ? "" : lent ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
  const due = dueText(first);
  const about = [loans.length > 1 && t("{0} loans", loans.length), due?.short, loans.length === 1 && !due && (settled ? formatDate(first.settledOn) : t("Since {0}", formatDate(first.date)))].filter(Boolean).join(" · ");

  const line = (
    <>
      <span className={"grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-bold uppercase " + personTint(first.key)}>{first.person[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{first.person}</span>
        <span className={"block text-[13px] " + (due?.late ? red : grey)}>{settled && <Badge status="settled" />} {about}</span>
      </span>
      <span className={"text-[17px] font-bold whitespace-nowrap tabular-nums " + color}>{formatMoney(total)}</span>
    </>
  );

  if (selection.on) {
    return (
      <li className="relative flex items-center gap-3 px-2 py-2.5">
        <SelectBox selection={selection} id={first.id} label={first.person + " " + formatMoney(first.amount)} />
        {line}
      </li>
    );
  }

  return (
    <li>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-2 py-2.5 text-start">
        {line}
        <Icon name="chevron" className={"text-slate-400 transition " + (open ? "rotate-180" : "")} />
      </button>
      {open && (
        <div className="mx-1 mb-3 rounded-2xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {loans.map((loan) => <Loan key={loan.id} loan={loan} onEdit={onEdit} onDeletePayment={onDeletePayment} />)}
          </ul>
          {!settled && (
            <button onClick={onPay} className={slimButton + "my-1.5 w-full text-white dark:text-slate-950 " + (lent ? "bg-emerald-600 dark:bg-emerald-300" : "bg-rose-600 dark:bg-rose-300")}>
              <Icon name={lent ? "down" : "up"} /> {lent ? t("Got money back") : t("I paid back")}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

// One loan of the person: when, what for, how much is back, and the pencil to change or delete it
function Loan({ loan, onEdit, onDeletePayment }) {
  const due = dueText(loan);
  return (
    <li id={"item-" + loan.id} className="py-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{formatDate(loan.date)}</p>
          {loan.note && <p className="text-[13px] break-words">{loan.note}</p>}
          {due && <p className={"text-[13px] " + (due.late ? red : grey)}>{due.text}</p>}
          {!loan.settled && <p className={"text-[13px] " + grey}>{loan.paid > 0 ? t("{0} of {1} is paid back", formatMoney(loan.paid), formatMoney(loan.amount)) : t("Nothing paid back yet")}</p>}
        </div>
        <b className="whitespace-nowrap tabular-nums">{formatMoney(loan.settled ? loan.amount : loan.left)}</b>
        <button onClick={() => onEdit(loan)} aria-label={t("Edit loan")} title={t("Edit loan")} className={iconButton + " -me-2 text-xl text-slate-500 dark:text-slate-300"}><Icon name="edit" /></button>
      </div>
      {!loan.settled && loan.paid > 0 && <div className="mt-1.5"><Meter value={loan.paid} max={loan.amount} label={t("Paid back")} /></div>}
      {loan.payments.length > 0 && (
        <ul className={"mt-1 text-[13px] " + grey}>
          {loan.payments.map((p) => (
            <li key={p.entry.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1"><Icon name="check" /> {t("Paid back")} · {formatDate(p.entry.date)}</span>
              <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
              <button onClick={() => onDeletePayment(p.entry)} aria-label={t("Delete payment")} title={t("Delete payment")} className={iconButton + " -me-2 text-lg"}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// { text: "3 days late, was due 5 Dec", short: "3 days late", late: true }, or null without a due date
function dueText(loan) {
  if (!loan.dueDate || loan.settled) return null;
  const late = daysLate(loan.dueDate);
  if (late > 0) {
    const short = late === 1 ? t("1 day late") : t("{0} days late", late);
    return { late: true, short, text: t("{0}, was due {1}", short, formatDayMonth(loan.dueDate)) };
  }
  const text = late === 0 ? t("Due today") : t("Due {0}", formatDate(loan.dueDate));
  return { late: false, short: text, text };
}

export default LoanPerson;
