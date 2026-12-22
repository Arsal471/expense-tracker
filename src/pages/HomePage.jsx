import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CategoryPie from "../components/CategoryPie";
import CloudError from "../components/CloudError";
import Icon from "../components/Icon";
import Meter from "../components/Meter";
import SpendingBars from "../components/SpendingBars";
import { useAuth } from "../context/AuthContext";
import { migrateLocalEntries } from "../data/expenses";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { categorySlices, getMoves, inRange, periodRange, spendingBars, sumMoves } from "../utils/dashboard";
import { formatDate, formatDayMonth, formatMoney, today } from "../utils/helpers";
import { getCustomerBalances, getKhataTotals } from "../utils/khata";
import { getLoans, loanTotals, sortActive } from "../utils/loans";
import { cardClass, inputClass, labelClass, pillClass } from "../constants/styles";
import { t } from "../i18n";

const PERIODS = { week: t("This week"), month: t("This month"), custom: t("Custom dates") };
const TABS = { expenses: t("Expenses"), khata: t("Khata"), loans: t("Loans") };
const realDate = (d) => d >= "2000-01-01" && d <= "2099-12-31"; // a half-typed year like 0002 is ignored

// 🏠 Home: everything at a glance
function HomePage() {
  const { user } = useAuth();
  const uid = user.uid;
  const personal = useUserCollection(uid, "expenses");
  const business = useUserCollection(uid, "business");
  const khata = useKhata();
  const parties = useUserCollection(uid, "customers");
  const sources = [personal, business, khata, parties];

  // 📦 Entries from before the cloud: Home is now the first page that opens, so they are moved from here too
  useEffect(() => {
    migrateLocalEntries(uid, cleanEntry).catch((err) => console.error(err));
  }, [uid]);

  // Tab and dates live in the URL, so "back" returns to the same view
  const [params, setParams] = useSearchParams();
  const set = (changes) => setParams({ ...Object.fromEntries(params), ...changes }, { replace: true });
  const tab = TABS[params.get("tab")] ? params.get("tab") : "expenses";
  const period = PERIODS[params.get("period")] ? params.get("period") : "month";
  const customFrom = params.get("from") || today().slice(0, 8) + "01";
  const customTo = params.get("to") || today();
  const [from, to] = periodRange(period, customFrom, customTo);

  const entries = useMemo(() => personal.items.map(cleanEntry), [personal.items]);
  const allMoves = useMemo(
    () => getMoves({ entries, business: business.items, khata: khata.items, parties: parties.items }),
    [entries, business.items, khata.items, parties.items],
  );
  const moves = useMemo(() => inRange(allMoves, from, to), [allMoves, from, to]);
  const sums = useMemo(() => sumMoves(moves), [moves]);

  if (sources.some((s) => s.loading)) {
    return <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t("Loading your data...")}</p>;
  }

  return (
    <>
      <CloudError error={sources.find((s) => s.error)?.error} />

      {/* 📅 Period */}
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(PERIODS).map(([key, label]) => (
          <button key={key} onClick={() => set({ period: key })} aria-pressed={period === key} className={pillClass(period === key)}>
            {label}
          </button>
        ))}
        <p className="text-[13px] text-slate-500 sm:ms-auto dark:text-slate-400">
          {formatDate(from)} – {formatDate(to)}
        </p>
      </div>
      {period === "custom" && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
          <label className={labelClass}>
            {t("From")}
            <input type="date" defaultValue={customFrom} onChange={(e) => realDate(e.target.value) && set({ from: e.target.value })} className={inputClass + " mt-1"} />
          </label>
          <label className={labelClass}>
            {t("To")}
            <input type="date" defaultValue={customTo} onChange={(e) => realDate(e.target.value) && set({ to: e.target.value })} className={inputClass + " mt-1"} />
          </label>
        </div>
      )}

      {/* 💰 Summary cards */}
      <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <SumCard label={t("Total spent")} value={sums.spent} cls="bg-rose-600 text-white" />
        <SumCard label={t("Money in")} value={sums.in} cls="bg-indigo-600 text-white" />
        <SumCard label={t("Money out")} value={sums.out} cls="bg-indigo-100 text-indigo-900 dark:bg-slate-800 dark:text-slate-100" />
        <SumCard label={t("Net balance")} value={sums.net} cls="bg-amber-400 text-indigo-900" />
      </dl>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {t("Personal and business together. Money in and out also has loans and khata payments; net is in − out.")}
      </p>

      {/* 🗂️ Tabs */}
      <div role="tablist" aria-label={t("Details")} className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {Object.entries(TABS).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => set({ tab: key })}
            className={
              "rounded-lg py-2.5 text-sm font-semibold transition " +
              (tab === key ? "bg-white text-indigo-600 dark:bg-slate-950 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400")
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-4">
        {tab === "expenses" && <ExpensesTab allMoves={allMoves} moves={moves} sums={sums} from={from} to={to} />}
        {tab === "khata" && <KhataTab parties={parties.items} entries={khata.items} from={from} to={to} />}
        {tab === "loans" && <LoansTab entries={entries} from={from} to={to} />}
      </div>
    </>
  );
}

function SumCard({ label, value, cls }) {
  return (
    <div className={"min-w-0 rounded-2xl p-4 " + cls}>
      <dt className="text-sm">{label}</dt>
      <dd className="text-xl leading-tight font-bold tracking-tight break-words sm:text-[22px]">{formatMoney(value)}</dd>
    </div>
  );
}

function Stat({ label, value, hint, color = "" }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={"font-bold break-words sm:text-lg " + color}>{formatMoney(value)}</dd>
      {hint && <dd className="text-xs text-slate-500 dark:text-slate-400">{hint}</dd>}
    </div>
  );
}

const Empty = ({ children }) => <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{children}</p>;

function OpenLink({ to, children }) {
  return (
    <Link to={to} className="text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
      {children}
    </Link>
  );
}

function ExpensesTab({ allMoves, moves, sums, from, to }) {
  const slices = useMemo(() => categorySlices(allMoves, moves), [allMoves, moves]);
  const chart = useMemo(() => spendingBars(moves, from, to), [moves, from, to]);
  const over = { day: t("Spending per day"), week: t("Spending per week"), month: t("Spending per month") };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={cardClass}>
        <h2 className="mb-4 text-lg font-bold tracking-tight">{t("Spending by category")}</h2>
        {sums.spent > 0 ? <CategoryPie slices={slices} /> : <Empty>{t("No expenses in these dates.")}</Empty>}
      </section>
      <section className={cardClass}>
        <h2 className="mb-1 text-lg font-bold tracking-tight">{over[chart.unit]}</h2>
        {sums.spent > 0 ? <SpendingBars key={from + to} {...chart} /> : <Empty>{t("No expenses in these dates.")}</Empty>}
      </section>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm lg:col-span-2">
        <OpenLink to="/personal">{t("Personal: {0}", formatMoney(sums.personal))}</OpenLink>
        <OpenLink to="/business-expenses">{t("Business: {0}", formatMoney(sums.business))}</OpenLink>
      </div>
    </div>
  );
}

const MAX_ROWS = 8;

function KhataTab({ parties, entries, from, to }) {
  const { list, totals, gave, got } = useMemo(() => {
    const balances = getCustomerBalances(parties, entries);
    const period = getCustomerBalances(parties, inRange(entries, from, to));
    return {
      list: balances.filter((c) => c.balance !== 0).sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance)),
      totals: getKhataTotals(balances),
      gave: period.reduce((sum, c) => sum + c.gave, 0),
      got: period.reduce((sum, c) => sum + c.got, 0),
    };
  }, [parties, entries, from, to]);
  const max = Math.abs(list[0]?.balance || 0);

  return (
    <section className={cardClass}>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={t("You will get")} value={totals.receivable} hint={t("right now")} color="text-emerald-600 dark:text-emerald-400" />
        <Stat label={t("You will give")} value={totals.payable} hint={t("right now")} color="text-rose-600 dark:text-rose-400" />
        <Stat label={t("You gave")} value={gave} hint={t("in these dates")} />
        <Stat label={t("You got")} value={got} hint={t("in these dates")} />
      </dl>

      <div className="mt-6 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">{t("Who owes whom")}</h2>
        <OpenLink to="/khata">{t("Open khata")}</OpenLink>
      </div>
      {list.length === 0 ? (
        <Empty>{parties.length === 0 ? t("No one in your khata yet.") : t("All settled")}</Empty>
      ) : (
        <ul className="mt-2">
          {list.slice(0, MAX_ROWS).map((c) => {
            const get = c.balance > 0;
            return (
              <li key={c.docId}>
                <Link to={"/khata/" + c.docId} className="-mx-2 block rounded-xl px-2 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{c.name}</span>
                    <span className={"font-bold whitespace-nowrap tabular-nums " + (get ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                      {get ? t("{0} to get", formatMoney(c.balance)) : t("{0} to give", formatMoney(-c.balance))}
                    </span>
                  </span>
                  <span className="mt-1.5 block h-2">
                    <span className={"block h-full rounded-e " + (get ? "bg-indigo-600 dark:bg-indigo-400" : "bg-rose-600 dark:bg-rose-400")} style={{ width: Math.max(1, (Math.abs(c.balance) / max) * 100) + "%" }} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > MAX_ROWS && <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t("and {0} more", list.length - MAX_ROWS)}</p>}
    </section>
  );
}

function LoansTab({ entries, from, to }) {
  const { active, totals, borrowed, lent, received } = useMemo(() => {
    const loans = getLoans(entries, "lent");
    const inDates = (type) => inRange(entries, from, to).reduce((sum, e) => (e.type === type ? sum + e.amount : sum), 0);
    return {
      active: sortActive(loans),
      totals: loanTotals(loans),
      borrowed: loanTotals(getLoans(entries, "borrowed")),
      lent: inDates("lend"),
      received: inDates("collect"),
    };
  }, [entries, from, to]);

  return (
    <section className={cardClass}>
      <dl className="grid grid-cols-3 gap-3">
        <Stat label={t("Total lent")} value={lent} hint={t("in these dates")} />
        <Stat label={t("Got back")} value={received} hint={t("in these dates")} />
        <Stat label={t("Still to get")} value={totals.left} hint={t("right now")} color="text-emerald-600 dark:text-emerald-400" />
      </dl>

      {totals.total > 0 && (
        <div className="mt-6">
          <Meter value={totals.paid} max={totals.total} label={t("Got back")} />
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {t("Since the start: {0} of {1} came back", formatMoney(totals.paid), formatMoney(totals.total))}
          </p>
        </div>
      )}
      {borrowed.left > 0 && (
        <p className="mt-2 text-sm font-semibold text-rose-600 dark:text-rose-400">{t("You also have to pay back {0}", formatMoney(borrowed.left))}</p>
      )}

      <div className="mt-6 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">{t("Money you lent")}</h2>
        <OpenLink to="/loans">{t("Open loans")}</OpenLink>
      </div>
      {active.length === 0 ? (
        <Empty>{t("Nobody owes you a loan right now.")}</Empty>
      ) : (
        <ul className="mt-2 space-y-4">
          {active.slice(0, MAX_ROWS).map((l) => (
            <li key={l.id}>
              <p className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{l.person}</span>{" "}
                  {l.dueDate && (
                    <span className={l.dueDate < today() ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}>
                      {l.dueDate < today() && <Icon name="alert" />} {l.dueDate < today() ? t("Overdue since {0}", formatDayMonth(l.dueDate)) : t("Due {0}", formatDayMonth(l.dueDate))}
                    </span>
                  )}
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums">{t("{0} left", formatMoney(l.left))}</span>
              </p>
              <Meter value={l.paid} max={l.amount} label={l.person} />
            </li>
          ))}
        </ul>
      )}
      {active.length > MAX_ROWS && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{t("and {0} more", active.length - MAX_ROWS)}</p>}
    </section>
  );
}

export default HomePage;
