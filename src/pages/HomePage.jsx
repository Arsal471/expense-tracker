import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import CloudError from "../components/CloudError";
import { Answer } from "../components/EntryApproval";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import PersonRow from "../components/PersonRow";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { migrateLocalEntries } from "../data/expenses";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { formatMoney, today } from "../utils/helpers";
import { getCustomerBalances, getKhataTotals, kindOf } from "../utils/khata";
import { getLoans, loanTotals } from "../utils/loans";
import { cardClass, gaveTint, getTint, gotTint, headingClass, oweTint, primaryButton, secondaryButton } from "../constants/styles";
import { t } from "../i18n";

const MAX_PEOPLE = 5;
const linkClass = "min-h-11 content-center text-sm font-semibold text-indigo-600 underline dark:text-indigo-300";
const softTint = "bg-indigo-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-200";

// 🏠 Home: who owes whom, and the four things people do most
function HomePage() {
  const { user } = useAuth();
  const uid = user.uid;
  const khata = useKhata();
  const parties = useUserCollection(uid, "customers");
  const personal = useUserCollection(uid, "expenses"); // only for the loans line

  // 📦 Entries from before the cloud are moved from here too, because this page opens first
  useEffect(() => {
    migrateLocalEntries(uid, cleanEntry).catch((err) => console.error(err));
  }, [uid]);

  const list = useMemo(() => getCustomerBalances(parties.items, khata.items), [parties.items, khata.items]);
  const people = useMemo(() => {
    const late = (c) => kindOf(c) === "customer" && c.balance > 0 && Boolean(c.dueDate) && c.dueDate < today();
    return [...list].sort((a, b) => late(b) - late(a) || Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name)).slice(0, MAX_PEOPLE);
  }, [list]);
  const loans = useMemo(() => {
    const entries = personal.items.map(cleanEntry);
    return { get: loanTotals(getLoans(entries, "lent")).left, give: loanTotals(getLoans(entries, "borrowed")).left };
  }, [personal.items]);

  if (khata.loading || parties.loading || personal.loading) return <Loading text={t("Loading your data...")} />;

  const error = khata.error || parties.error || personal.error;
  const totals = getKhataTotals(list);
  const owing = list.filter((c) => c.balance > 0).length;
  const owed = list.filter((c) => c.balance < 0).length;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <CloudError error={error} />

      <div className="grid grid-cols-2 gap-3">
        <Total to="/khata?filter=lena" icon="down" label={t("You will get")} amount={totals.receivable} color={getTint} note={owing === 0 ? t("Nobody yet") : owing === 1 ? t("From 1 person") : t("From {0} people", owing)} />
        <Total to="/khata?filter=dena" icon="up" label={t("You will give")} amount={totals.payable} color={oweTint} note={owed === 0 ? t("Nobody yet") : owed === 1 ? t("To 1 person") : t("To {0} people", owed)} />
      </div>

      {list.length > 0 && (
        <nav aria-label={t("Add")} className={cardClass + " grid grid-cols-4 gap-1 px-2 py-4"}>
          <Quick to="/khata?pick=gave" icon="up" label={t("You gave")} color={gaveTint} />
          <Quick to="/khata?pick=got" icon="down" label={t("You got")} color={gotTint} />
          <Quick to="/personal?new=1" icon="receipt" label={t("Expense")} />
          <Quick to="/khata?add=1" icon="user" label={t("Add person")} />
        </nav>
      )}

      <Waiting khata={khata} parties={parties.items} />

      {list.length > 0 ? (
        <section>
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className={headingClass}>{t("People")}</h2>
            <Link to="/khata" className={linkClass}>{t("See all")}</Link>
          </div>
          <ul className={cardClass + " px-2 py-2"}>
            {people.map((c) => <li key={c.docId}><PersonRow party={c} /></li>)}
          </ul>
        </section>
      ) : !error && <Start />}

      <div className="space-y-2">
        {(loans.get > 0 || loans.give > 0) && (
          <More to="/loans" icon="swap" title={t("Loans")} text={[loans.get > 0 && t("{0} to get", formatMoney(loans.get)), loans.give > 0 && t("{0} to give", formatMoney(loans.give))].filter(Boolean).join(" · ")} />
        )}
        <More to="/summary" icon="chart" title={t("Spending and charts")} text={t("Where your money goes")} />
      </div>
    </div>
  );
}

function Total({ to, icon, label, amount, note, color }) {
  return (
    <Link to={to} className={"min-w-0 rounded-2xl p-4 transition hover:brightness-95 " + color}>
      <span className="flex items-center gap-1.5 text-[15px] font-semibold"><Icon name={icon} /> {label}</span>
      <span className="block text-2xl leading-tight font-extrabold tracking-tight break-words tabular-nums">{formatMoney(amount)}</span>
      <span className="block text-[13px]">{note}</span>
    </Link>
  );
}

function Quick({ to, icon, label, color = softTint }) {
  return (
    <Link to={to} className="group flex flex-col items-center gap-2 text-center text-[13px] font-semibold">
      <span className={"grid h-15 w-15 place-items-center rounded-[18px] text-2xl transition group-active:scale-95 " + color}><Icon name={icon} /></span>
      {label}
    </Link>
  );
}

function More({ to, icon, title, text }) {
  return (
    <Link to={to} className={cardClass + " flex min-h-14 items-center gap-3 py-3 transition hover:bg-slate-100 dark:hover:bg-slate-800"}>
      <Icon name={icon} className="text-xl text-indigo-600 dark:text-indigo-300" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[13px] text-slate-500 dark:text-slate-400">{text}</span>
      </span>
      <Icon name="chevron" className="-rotate-90 text-slate-500 rtl:rotate-90 dark:text-slate-400" />
    </Link>
  );
}

const waitingCard = "rounded-2xl bg-amber-50 p-4 text-amber-800 dark:bg-amber-500/10 dark:text-amber-100";

// 🤝 Invitations and the newest entry of a shared khata that waits for my answer
function Waiting({ khata, parties }) {
  const waiting = khata.items.filter((e) => e.needsMe).sort((a, b) => b.createdAt - a.createdAt);
  const [entry] = waiting;
  return (
    <>
      {khata.invites.map((s) => (
        <section key={s.docId} className={waitingCard}>
          <p className="font-semibold">{t("{0} invited you to keep a khata together", s.names[s.owner] || t("Someone"))}</p>
          <Link to={"/join/" + s.docId} className={primaryButton + " mt-3 block text-center"}>{t("Open")}</Link>
        </section>
      ))}
      {entry && (
        <section className={waitingCard}>
          <p className="font-semibold">{waitingText(entry, parties.find((c) => c.docId === entry.customerId))}</p>
          <p className="text-sm">{entry.counted ? t("Until it is accepted, the old entry stays in the balance.") : t("It counts after you accept it.")}</p>
          <Answer key={entry.docId} entry={entry} />
          <Link to={waiting.length > 1 ? "/notifications" : "/khata/" + entry.customerId} className="mt-1 block min-h-11 content-center text-sm font-semibold underline">
            {waiting.length > 1 ? t("See all {0} waiting entries", waiting.length) : t("See the entry")}
          </Link>
        </section>
      )}
    </>
  );
}

function waitingText(entry, party) {
  const name = party?.name || t("Someone");
  const amount = formatMoney(entry.amount);
  if (entry.removing) return t("{0} wants to delete the entry of {1}", name, amount);
  if (entry.change) return t("{0} wants to change the entry of {1}", name, amount);
  if (kindOf(party) === "supplier") return entry.type === "gave" ? t("{0} says you paid them {1}", name, amount) : t("{0} says you took goods worth {1}", name, amount);
  return entry.type === "gave" ? t("{0} says you gave them {1}", name, amount) : t("{0} says they paid you {1}", name, amount);
}

const STEPS = [
  [t("Add a person"), t("Someone you give to or take from")],
  [t("Write what you gave or got"), t("Just the amount is enough")],
  [t("See who owes whom"), t("The app adds it up for you")],
];

// 👋 For someone whose khata is still empty
function Start() {
  return (
    <>
      <section className={cardClass}>
        <h2 className="text-2xl font-bold tracking-tight">{t("Start your khata")}</h2>
        <p className="text-slate-500 dark:text-slate-400">{t("It takes one minute.")}</p>
        <ol className="mt-4 space-y-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex items-center gap-3.5">
              <span aria-hidden="true" className={"grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold " + softTint}>{i + 1}</span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-slate-500 dark:text-slate-400">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link to="/khata?add=1" className={primaryButton + " mt-5 block min-h-13 text-center text-base!"}>{t("Add first person")}</Link>
      </section>
      <Link to="/personal?new=1" className={secondaryButton + " block min-h-13 text-center text-base!"}><Icon name="receipt" /> {t("Write an expense")}</Link>
    </>
  );
}

export default HomePage;
