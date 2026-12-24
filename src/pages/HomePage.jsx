import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CloudError from "../components/CloudError";
import Icon from "../components/Icon";
import Loading from "../components/Loading";
import MonthChart from "../components/MonthChart";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { migrateLocalEntries } from "../data/expenses";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { formatMoney, getBalances, today } from "../utils/helpers";
import { getCustomerBalances, getKhataTotals } from "../utils/khata";
import { cardClass, headingClass, primaryButton, secondaryButton } from "../constants/styles";
import { t } from "../i18n";

const PAGES = [
  ["/profile", "user", t("Profile")],
  ["/personal", "wallet", t("Personal")],
  ["/khata", "book", t("Khata")],
  ["/cashbook", "cash", t("Cashbook")],
  ["/business-expenses", "receipt", t("Shop costs")],
  ["/reports", "chart", t("Reports")],
];

// 🏠 Home: two totals, a way to every page, and where this month's money went.
// Loans are inside Personal, notifications are the bell in the header
function HomePage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const khata = useKhata();
  const parties = useUserCollection(uid, "customers");
  const personal = useUserCollection(uid, "expenses");
  const [month, setMonth] = useState(() => today().slice(0, 7));

  // 📦 Entries from before the cloud are moved from here too, because this page opens first
  useEffect(() => {
    migrateLocalEntries(uid, cleanEntry).catch((err) => console.error(err));
  }, [uid]);

  const entries = useMemo(() => personal.items.map(cleanEntry), [personal.items]);
  const money = useMemo(() => getBalances(entries).total, [entries]);
  // all people together: more to get than to give, or the other way round
  const khataTotal = useMemo(() => {
    const totals = getKhataTotals(getCustomerBalances(parties.items, khata.items));
    return totals.receivable - totals.payable;
  }, [parties.items, khata.items]);

  if (khata.loading || parties.loading || personal.loading) return <Loading text={t("Loading your data...")} />;

  const error = khata.error || parties.error || personal.error;
  const empty = parties.items.length === 0 && entries.length === 0;

  function openCategory(category) {
    navigate("/personal", { state: { category, month } });
    window.scrollTo(0, 0); // the chart is far down on this page
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <CloudError error={error} />

      <div className="grid grid-cols-2 gap-3">
        <TotalCard to="/personal" icon="wallet" title={t("Personal")} amount={money} note={t("Your money now")} color="from-indigo-500 to-indigo-700 text-white" />
        <TotalCard to="/khata" icon="book" title={t("Khata")} amount={Math.abs(khataTotal)} note={khataTotal > 0 ? t("You will get") : khataTotal < 0 ? t("You will give") : t("All settled")} color="from-amber-200 to-amber-400 text-amber-950" />
      </div>

      <nav aria-label={t("Main")} className="grid grid-cols-3 gap-2.5">
        {PAGES.map(([to, icon, label]) => (
          <Link key={to} to={to} className={cardClass + " grid min-h-24 content-center justify-items-center gap-2 px-1! py-3! text-center transition hover:bg-slate-100 active:scale-[0.98] dark:hover:bg-slate-800"}>
            <Icon name={icon} className="text-[30px] text-indigo-600 dark:text-indigo-300" />
            <span className="text-sm font-semibold">{label}</span>
          </Link>
        ))}
      </nav>

      {!empty ? (
        <section>
          <h2 className={headingClass + " mb-2"}>{t("Personal expenses")}</h2>
          <MonthChart expenses={entries} month={month} onMonthChange={setMonth} onPick={openCategory} />
        </section>
      ) : !error && <Start />}
    </div>
  );
}

// One of the two big cards at the top
function TotalCard({ to, icon, title, amount, note, color }) {
  return (
    <Link to={to} className={"min-w-0 rounded-3xl bg-linear-to-br p-4 shadow-card transition hover:brightness-95 max-[359px]:p-3 " + color}>
      <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon name={icon} className="text-lg" /> {title}</span>
      <span className="mt-2.5 block text-[22px] leading-tight font-extrabold tracking-tight break-words tabular-nums max-[359px]:text-xl">{formatMoney(amount)}</span>
      <span className="mt-1 block text-[13px]">{note}</span>
    </Link>
  );
}

const STEPS = [
  [t("Add a person"), t("Someone you give to or take from")],
  [t("Write what you gave or got"), t("Just the amount is enough")],
  [t("See who owes whom"), t("The app adds it up for you")],
];

// 👋 For someone who has not written anything yet
function Start() {
  return (
    <section className={cardClass}>
      <h2 className="text-2xl font-bold tracking-tight">{t("Start your khata")}</h2>
      <p className="text-slate-500 dark:text-slate-400">{t("It takes one minute.")}</p>
      <ol className="mt-4 space-y-4">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="flex items-center gap-3.5">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 dark:bg-slate-800 dark:text-indigo-200">{i + 1}</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-slate-500 dark:text-slate-400">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/khata?add=1" className={primaryButton + " mt-5 block min-h-11 text-center text-base!"}>{t("Add first person")}</Link>
      <Link to="/personal?new=1" className={secondaryButton + " mt-2.5 block min-h-11 text-center text-base!"}><Icon name="receipt" /> {t("Write an expense")}</Link>
    </section>
  );
}

export default HomePage;
