import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addCustomer } from "../data/khata";
import { useLinkReplies, useLinks } from "../data/links";
import { formatPhone, getCustomerBalances, getKhataTotals, kindOf, PARTY, phoneMatches } from "../utils/khata";
import { getCashFlows, cashSummary, sumExpenses } from "../utils/business";
import { downloadCsv } from "../utils/csv";
import { formatMoney, formatDayMonth, today } from "../utils/helpers";
import { cardClass, gaveTint, getTint, gotTint, headingClass, iconButton, inputClass, oweTint, pillClass } from "../constants/styles";
import Icon from "../components/Icon";
import { LiveBadge } from "../components/KhataActions";
import { t, ltr } from "../i18n";
import Loading from "../components/Loading";
import CloudError from "../components/CloudError";
import { showDone } from "../utils/notice";

// 📒 Digital Khata: all customers with their balances
function KhataPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useKhata();
  const business = useUserCollection(uid, "business");
  const links = useLinks(uid);
  const replies = useLinkReplies(uid);
  const [kind, setKind] = useState("all"); // all | customer | supplier

  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false); // search box open?
    const listRef = useRef(null);

  // The filter lives in the URL, so the bell in the header can open /khata?filter=due
  // and so does the tab: /khata?tab=live = only the khatas kept together with the other person
  const [params, setParams] = useSearchParams();
  const liveTab = params.get("tab") === "live";
  const filter = params.get("filter") || "all"; // all | lena | dena | settled | due
  const setView = (tab, value) => setParams({ ...(tab && { tab: "live" }), ...(value !== "all" && { filter: value }) }, { replace: true });
  const setFilter = (value) => setView(liveTab, value);

  // Home opens /khata?pick=gave (or got) to choose who the entry is for, and /khata?add=1 to add a person
  const [picking, setPicking] = useState(() => (["gave", "got"].includes(params.get("pick")) ? params.get("pick") : null)); // null | "gave" | "got"
  const [adding, setAdding] = useState(() => params.has("add"));
  const addRef = useRef(null);
  const loading = customers.loading || entries.loading || business.loading;
  const target = useRef(params.has("add") ? addRef : picking ? listRef : null); // what to show first
  useEffect(() => {
    if (loading) return;
    target.current?.current?.scrollIntoView({ block: "start" });
    target.current = null;
  }, [loading]);

  const list = useMemo(
    () => getCustomerBalances(customers.items, entries.items),
    [customers.items, entries.items],
  );
  const totals = useMemo(() => getKhataTotals(list), [list]);

  // 💵 Today's cash and expenses (see utils/business.js)
  const todayStats = useMemo(() => {
    const t = today();
    const flows = getCashFlows(business.items, entries.items, customers.items);
    return { ...cashSummary(flows, t, t), expenses: sumExpenses(business.items, t, t) };
  }, [business.items, entries.items, customers.items]);

  // 🤝 Shared khatas: customer id → "live" (both keep it) or "open" (invited, not joined yet)
  const shared = useMemo(
    () => Object.fromEntries(entries.groups.filter(({ share }) => ["live", "open"].includes(share.state)).map(({ share }) => [share.parties[uid], share.state])),
    [entries.groups, uid],
  );
  const inTab = useMemo(() => (liveTab ? list.filter((c) => shared[c.docId]) : list), [list, liveTab, shared]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inTab
      .filter((c) => kind === "all" || kindOf(c) === kind)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || phoneMatches(c.phone, q))
      .filter(
        (c) =>
          filter === "all" ||
          (filter === "lena" && c.balance > 0) ||
          (filter === "dena" && c.balance < 0) ||
          (filter === "settled" && c.balance === 0) ||
          (filter === "due" && hasDue(c)),
      )
      .sort((a, b) =>
        filter === "due"
          ? a.dueDate.localeCompare(b.dueDate) // most overdue first
          : Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name),
      );
  }, [inTab, search, filter, kind]);

  // 💬 Customers who said through their link that the khata is wrong
  const disputed = useMemo(() => {
    const wrong = new Set(replies.items.filter((r) => r.answer === "wrong").map((r) => r.docId));
    return new Set(links.items.filter((l) => wrong.has(l.docId)).map((l) => l.customerId));
  }, [links.items, replies.items]);

  // 🤝 Entries of shared khatas that wait for my answer: customer id → how many
  const waiting = useMemo(() => {
    const count = {};
    entries.items.forEach((e) => {
      if (e.needsMe) count[e.customerId] = (count[e.customerId] || 0) + 1;
    });
    return count;
  }, [entries.items]);

  function toggleSearch() {
    setSearching(!searching);
    if (searching) setSearch("");
  }

  function exportCsv() {
    downloadCsv(`khata-balances-${today()}.csv`, [
      ["Name", "Type", "Mobile", "Opening", "Total gave", "Total got", "Balance", "Status", "Last entry"],
      ...list.map((c) => [
        c.name, kindOf(c), formatPhone(c.phone), c.openingType === "payable" ? -c.openingBalance : c.openingBalance,
        c.gave, c.got, c.balance, c.balance > 0 ? "To get" : c.balance < 0 ? "To give" : "Settled", c.lastDate,
      ]),
    ]);
  }

  function handleAdd(data) {
    const id = addCustomer(uid, data);
    setAdding(false);
    showDone(t("{0} added", data.name));
    navigate("/khata/" + id);
  }

  if (loading) {
    return <Loading text={t("Loading khata...")} />;
  }

  const error = customers.error || entries.error || business.error;

  // 👆 "You gave" / "You got": first choose who, then their page opens with the form ready
  function startEntry(type) {
    setPicking(picking === type ? null : type);
    if (filter === "due") setFilter("all");
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showDue() {
    setPicking(null);
    setFilter(filter === "due" ? "all" : "due");
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openForm() {
    setAdding(true);
    setPicking(null);
  }

  const rowQuery = picking ? "?entry=" + picking : filter === "due" ? "?entry=remind" : "";
  // the two boxes are sized by amount, but never so small that the number doesn't fit
  const sum = totals.receivable + totals.payable;
  const getShare = sum === 0 ? 50 : Math.min(60, Math.max(40, (totals.receivable / sum) * 100));

  return (
    <div className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-12">
      {/* 💰 Business dashboard */}
      <section>
        <CloudError error={error} />

        <Link to="/cashbook" className="block">
          <p className="text-[15px] text-slate-500 dark:text-slate-400">{t("Cash in hand")}</p>
          <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (todayStats.closing < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
            {formatMoney(todayStats.closing)}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Today: {0} in, {1} out, {2} expenses", num(todayStats.cashIn), num(todayStats.cashOut), num(todayStats.expenses))}
          </p>
        </Link>

        <div className="mt-5 grid gap-1" style={{ gridTemplateColumns: `${getShare}fr ${100 - getShare}fr` }}>
          <button onClick={() => setFilter(filter === "lena" ? "all" : "lena")} aria-pressed={filter === "lena"} className={"min-w-0 rounded-s-2xl rounded-e px-4 py-3 text-start transition hover:brightness-95 " + getTint}>
            <span className="block text-sm">{t("You will get")}</span>
            <span className="block text-xl leading-tight font-bold tracking-tight tabular-nums">{formatMoney(totals.receivable)}</span>
          </button>
          <button onClick={() => setFilter(filter === "dena" ? "all" : "dena")} aria-pressed={filter === "dena"} className={"min-w-0 rounded-s rounded-e-2xl px-4 py-3 text-start transition hover:brightness-95 " + oweTint}>
            <span className="block text-sm">{t("You will give")}</span>
            <span className="block text-xl leading-tight font-bold tracking-tight tabular-nums">{formatMoney(totals.payable)}</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          <Action icon="up" label={t("You gave")} color={gaveTint} on={picking === "gave"} onClick={() => startEntry("gave")} />
          <Action icon="down" label={t("You got")} color={gotTint} on={picking === "got"} onClick={() => startEntry("got")} />
          <Action icon="plus" label={t("Customer")} on={adding} onClick={() => (adding ? setAdding(false) : openForm())} />
          <Action icon="send" label={t("Remind")} on={filter === "due"} onClick={showDue} />
        </div>

        {/* ➕ Add customer / supplier */}
        {adding && (
          <div ref={addRef} className={cardClass + " mt-5 scroll-mt-4"}>
            <h2 className="mb-4 text-lg font-bold">{t("Add customer or supplier")}</h2>
            <CustomerForm parties={customers.items} defaultKind={kind === "supplier" ? "supplier" : "customer"} onSubmit={handleAdd} onCancel={() => setAdding(false)} />
          </div>
        )}
      </section>

      {/* 📋 Customers and suppliers */}
      <section ref={listRef} className="mt-6 scroll-mt-4 lg:mt-0">
        <div className="flex items-center justify-between">
          <h2 className={headingClass}>{t("Khata")}</h2>
          <div className="-me-2.5 flex">
            <button onClick={exportCsv} disabled={list.length === 0} aria-label={t("Download CSV")} title={t("Download CSV")} className={iconButton + " disabled:opacity-40"}>
              <Icon name="download" />
            </button>
            <button onClick={toggleSearch} aria-expanded={searching} aria-label={t("Search and filter")} title={t("Search and filter")} className={iconButton}>
              <Icon name={searching ? "close" : "search"} />
            </button>
          </div>
        </div>

        {searching && (
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_11rem]">
            <input value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} placeholder={t("Search name or number")} aria-label={t("Search name or number")} autoFocus />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className={inputClass} aria-label={t("Show")}>
              <option value="all">{t("All balances")}</option>
              <option value="lena">{t("They owe me")}</option>
              <option value="dena">{t("I owe them")}</option>
              <option value="settled">{t("Settled")}</option>
              <option value="due">{t("Payment due")}</option>
            </select>
          </div>
        )}

        <div className="mt-2 grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1 dark:bg-slate-900">
          {[false, true].map((tab) => (
            <button
              key={String(tab)}
              onClick={() => setView(tab, filter)}
              aria-pressed={liveTab === tab}
              className={"flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold transition " + (liveTab === tab ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-indigo-900 dark:text-slate-400 dark:hover:text-slate-100")}
            >
              {tab ? t("Live Khata") : t("Your Khata")}
              {tab && <LiveBadge>{t("New")}</LiveBadge>}
            </button>
          ))}
        </div>

        {liveTab && entries.invites.map((s) => (
          <Link key={s.docId} to={"/join/" + s.docId} className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-amber-100 px-4 py-2 text-sm font-semibold text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
            {t("{0} invited you to keep a khata together", s.names[s.owner] || t("Someone"))}
            <span className="shrink-0 underline">{t("Open")}</span>
          </Link>
        ))}

        <div className="mt-3 flex flex-wrap gap-2">
          {["all", "customer", "supplier"].map((k) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={pillClass(kind === k)}>
              {k === "all" ? t("All") : t(PARTY[k].plural)} ({k === "all" ? inTab.length : inTab.filter((c) => kindOf(c) === k).length})
            </button>
          ))}
        </div>

        {(picking || filter !== "all") && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-amber-100 py-1 pe-1 ps-4 text-sm font-medium text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
            <p>
              {picking === "gave" ? t("Who did you give to?") : picking === "got" ? t("Who did you get it from?") : FILTER_TEXT[filter]}
            </p>
            <button onClick={() => { setPicking(null); setFilter("all"); }} aria-label={t("Clear")} className={iconButton + " text-lg hover:bg-amber-300/40"}>
              <Icon name="close" />
            </button>
          </div>
        )}

        {shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {list.length === 0
              ? t("Your khata is empty. Tap Customer to add the first one.")
              : inTab.length === 0
                ? t("No live khata yet. Open a customer, tap Live Khata and invite them. Then you both see the same khata.")
              : filter === "due"
                ? t("No payment dates set. Open a customer, tap Set date and choose a due date.")
                : t("Nothing matches.")}
          </p>
        ) : (
          <ul className="mt-2">
            {shown.map((c) => (
              <li key={c.docId}>
                <Link to={"/khata/" + c.docId + rowQuery} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition hover:bg-slate-100 dark:hover:bg-slate-900">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 uppercase dark:bg-slate-800 dark:text-indigo-300">
                    {c.name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className="truncate">{c.name}</span>
                      {shared[c.docId] && <LiveBadge>{shared[c.docId] === "live" ? t("Live") : t("Invited")}</LiveBadge>}
                    </span>
                    <RowNote party={c} disputed={disputed.has(c.docId)} waiting={waiting[c.docId]} />
                  </span>
                  <span className={"text-end " + (c.balance > 0 ? "text-emerald-600 dark:text-emerald-400" : c.balance < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
                    <span className="block text-[17px] font-bold whitespace-nowrap tabular-nums">{num(Math.abs(c.balance))}</span>
                    <span className="block text-[13px]">{c.balance > 0 ? t("to get") : c.balance < 0 ? t("to give") : t("settled")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const FILTER_TEXT = {
  due: t("Customers with a payment date. Tap one to send a reminder."),
  lena: t("Showing who owes you"),
  dena: t("Showing who you owe"),
  settled: t("Showing settled accounts"),
};

// 4500 → "4,500" (the list has no room for "Rs" on every row)
const num = (n) => ltr(Number(n).toLocaleString("en-PK"));

const hasDue = (c) => kindOf(c) === "customer" && c.balance > 0 && Boolean(c.dueDate);

// Second line of a row: the payment date if there is one, otherwise phone / last entry
function RowNote({ party: c, disputed, waiting }) {
  if (waiting) return <span className="block truncate text-[13px] font-semibold text-indigo-600 dark:text-indigo-300">{waiting === 1 ? t("1 entry waits for you") : t("{0} entries wait for you", waiting)}</span>;
  if (disputed) return <span className="block truncate text-[13px] font-semibold text-rose-600 dark:text-rose-400">{t("Says the khata is wrong")}</span>;
  if (hasDue(c)) {
    const now = today();
    const late = c.dueDate < now;
    return (
      <span className={"block truncate text-[13px] " + (late ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
        {late ? t("Overdue since {0}", formatDayMonth(c.dueDate)) : c.dueDate === now ? t("Due today") : t("Due {0}", formatDayMonth(c.dueDate))}
      </span>
    );
  }
  const parts = [kindOf(c) === "supplier" ? t("Supplier") : ltr(formatPhone(c.phone)) || t("No number")];
  if (c.lastDate) parts.push(t("last {0}", formatDayMonth(c.lastDate)));
  return <span className="block truncate text-[13px] text-slate-500 dark:text-slate-400">{parts.join(t(", "))}</span>;
}

function Action({ icon, label, color = "bg-indigo-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-200", on, onClick }) {
  return (
    <button onClick={onClick} aria-pressed={on} className="group flex flex-col items-center gap-2 text-[13px] font-semibold">
      <span className={"grid h-14 w-14 place-items-center rounded-[18px] text-xl transition group-active:scale-95 " + color + (on ? " ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-950" : "")}>
        <Icon name={icon} />
      </span>
      {label}
    </button>
  );
}

export default KhataPage;
