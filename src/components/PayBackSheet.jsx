import BottomSheet from "./BottomSheet";
import PersonRow from "./PersonRow";
import { daysLate, formatDayMonth, formatMoney } from "../utils/helpers";
import { t } from "../i18n";

const grey = "text-slate-500 dark:text-slate-400";
const red = "text-rose-600 dark:text-rose-400";

// 💸 Everyone I have to pay, one line each. A tap opens the payment form, where a part of the amount is fine too.
//   loans = open borrowed loans, onPick(loan)
//   khata = people from getCustomerBalances() I owe. Their payment is written on their own page
function PayBackSheet({ loans, khata, onPick, onClose }) {
  return (
    <BottomSheet title={t("Who are you paying?")} onClose={onClose}>
      {loans.length + khata.length === 0 && (
        <p className="py-4 text-slate-600 dark:text-slate-300">{t("You don't have to pay anyone right now.")}</p>
      )}
      {loans.length > 0 && (
        <section>
          <h3 className={"text-sm font-semibold " + grey}>{t("Loans")}</h3>
          <ul className="-mx-2 divide-y divide-slate-200 dark:divide-slate-800">
            {loans.map((loan) => <li key={loan.id}><LoanRow loan={loan} onClick={() => onPick(loan)} /></li>)}
          </ul>
        </section>
      )}
      {khata.length > 0 && (
        <section className={loans.length > 0 ? "mt-4" : ""}>
          <h3 className={"text-sm font-semibold " + grey}>{t("Khata")}</h3>
          <ul className="-mx-2 divide-y divide-slate-200 dark:divide-slate-800">
            {khata.map((party) => <li key={party.docId}><PersonRow party={party} query="?entry=gave" /></li>)}
          </ul>
        </section>
      )}
    </BottomSheet>
  );
}

function LoanRow({ loan, onClick }) {
  const late = loan.dueDate ? daysLate(loan.dueDate) : null;
  const note = late === null ? t("Since {0}", formatDayMonth(loan.date))
    : late > 0 ? (late === 1 ? t("1 day late") : t("{0} days late", late))
    : late === 0 ? t("Due today") : t("Due {0}", formatDayMonth(loan.dueDate));
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-start transition hover:bg-slate-100 dark:hover:bg-slate-800">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">{loan.person[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{loan.person}</span>
        <span className={"block truncate text-[13px] " + (late > 0 ? "font-semibold " + red : grey)}>{[note, loan.note].filter(Boolean).join(" · ")}</span>
      </span>
      <span className={"text-end " + red}>
        <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{formatMoney(loan.left)}</span>
        <span className="block text-[13px] font-semibold">{t("you owe")}</span>
      </span>
    </button>
  );
}

export default PayBackSheet;
