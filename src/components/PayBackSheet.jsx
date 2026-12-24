import BottomSheet from "./BottomSheet";
import PersonRow from "./PersonRow";
import { daysLate, formatDate, formatDayMonth, formatMoney } from "../utils/helpers";
import { personTint } from "../constants/styles";
import { t } from "../i18n";

const grey = "text-slate-500 dark:text-slate-400";
const green = "text-emerald-600 dark:text-emerald-400";
const red = "text-rose-600 dark:text-rose-400";

// 💸 Everyone who has to pay me (side "lent"), or whom I have to pay ("borrowed"), one line each. A tap opens the payment form, where a part of the amount is fine too.
//   onePerson = the loans are all of one person, so the question is which loan
//   loans = open loans of that side, onPick(loan)
//   khata = the same from getCustomerBalances(). Their payment is written on their own page
function PayBackSheet({ side, onePerson, loans, khata, onPick, onClose }) {
  const lent = side === "lent";
  return (
    <BottomSheet title={onePerson ? t("Which loan is this for?") : lent ? t("Who paid you back?") : t("Who are you paying?")} onClose={onClose}>
      {loans.length + khata.length === 0 && (
        <p className="py-4 text-slate-600 dark:text-slate-300">{lent ? t("Nobody has to pay you right now.") : t("You don't have to pay anyone right now.")}</p>
      )}
      {loans.length > 0 && (
        <section>
          {!onePerson && <h3 className={"text-sm font-semibold " + grey}>{t("Loans")}</h3>}
          <ul className="-mx-2 divide-y divide-slate-200 dark:divide-slate-800">
            {loans.map((loan) => <li key={loan.id}><LoanRow title={onePerson ? formatDate(loan.date) : loan.person} lent={lent} loan={loan} onClick={() => onPick(loan)} /></li>)}
          </ul>
        </section>
      )}
      {khata.length > 0 && (
        <section className={loans.length > 0 ? "mt-4" : ""}>
          <h3 className={"text-sm font-semibold " + grey}>{t("Khata")}</h3>
          <ul className="-mx-2 divide-y divide-slate-200 dark:divide-slate-800">
            {khata.map((party) => <li key={party.docId}><PersonRow party={party} query={lent ? "?entry=got" : "?entry=gave"} /></li>)}
          </ul>
        </section>
      )}
    </BottomSheet>
  );
}

function LoanRow({ title, lent, loan, onClick }) {
  const late = loan.dueDate ? daysLate(loan.dueDate) : null;
  const note = late === null ? t("Since {0}", formatDayMonth(loan.date))
    : late > 0 ? (late === 1 ? t("1 day late") : t("{0} days late", late))
    : late === 0 ? t("Due today") : t("Due {0}", formatDayMonth(loan.dueDate));
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-start transition hover:bg-slate-100 dark:hover:bg-slate-800">
      <span className={"grid h-11 w-11 shrink-0 place-items-center rounded-full font-bold uppercase " + personTint(loan.key)}>{loan.person[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className={"block truncate text-[13px] " + (late > 0 ? "font-semibold " + red : grey)}>{[note, loan.note].filter(Boolean).join(" · ")}</span>
      </span>
      <span className={"text-end " + (lent ? green : red)}>
        <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{formatMoney(loan.left)}</span>
        <span className="block text-[13px] font-semibold">{lent ? t("owes you") : t("you owe")}</span>
      </span>
    </button>
  );
}

export default PayBackSheet;
