import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import BalanceTotals from "../components/BalanceTotals";
import CloudError from "../components/CloudError";
import CustomerForm from "../components/CustomerForm";
import Icon from "../components/Icon";
import { LiveBadge } from "../components/KhataActions";
import Loading from "../components/Loading";
import PersonRow from "../components/PersonRow";
import Tip from "../components/Tip";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addCustomer } from "../data/khata";
import { useLinkReplies, useLinks } from "../data/links";
import { formatPhone, getCustomerBalances, hasDue, kindOf, phoneMatches, notDeleted } from "../utils/khata";
import { downloadCsv } from "../utils/csv";
import { today } from "../utils/helpers";
import { showDone } from "../utils/notice";
import { cardClass, iconButton, inputClass, pillClass, primaryButton, secondaryButton } from "../constants/styles";
import { t } from "../i18n";

const FILTERS = { all: t("All"), lena: t("Owe you"), dena: t("You owe"), live: t("Live Khata") };
const MORE_FILTERS = { due: t("Payment date"), customer: t("Customers"), supplier: t("Suppliers"), settled: t("Settled") };

// 📒 Khata: everyone with their balance
function KhataPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useKhata();
  const links = useLinks(uid);
  const replies = useLinkReplies(uid);
  const [search, setSearch] = useState("");

  // What is open lives in the URL, so other pages can link to it and the phone's Back button closes it:
  //   /khata?filter=due     only those people
  //   /khata?pick=gave      choose who the entry is for (or pick=got)
  //   /khata?add=1          the form for a new person
  const [params, setParams] = useSearchParams();
  const wanted = params.get("filter");
  const filter = FILTERS[wanted] || MORE_FILTERS[wanted] ? wanted : "all";
  const picking = ["gave", "got"].includes(params.get("pick")) ? params.get("pick") : null;
  const adding = params.has("add");
  const [more, setMore] = useState(false);

  const list = useMemo(() => getCustomerBalances(customers.items.filter(notDeleted), entries.items), [customers.items, entries.items]);

  // 🤝 Shared khatas: customer id → "live" (both keep it) or "open" (invited, not joined yet)
  const shared = useMemo(
    () => Object.fromEntries(entries.groups.filter(({ share }) => ["live", "open"].includes(share.state)).map(({ share }) => [share.parties[uid], share.state])),
    [entries.groups, uid],
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const inFilter = {
      all: () => true,
      lena: (c) => c.balance > 0,
      dena: (c) => c.balance < 0,
      settled: (c) => c.balance === 0,
      due: hasDue,
      live: (c) => shared[c.docId],
      customer: (c) => kindOf(c) === "customer",
      supplier: (c) => kindOf(c) === "supplier",
    }[filter];
    return list
      .filter((c) => picking || inFilter(c))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || phoneMatches(c.phone, q))
      .sort((a, b) =>
        filter === "due" && !picking
          ? a.dueDate.localeCompare(b.dueDate) // most overdue first
          : Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name),
      );
  }, [list, search, filter, picking, shared]);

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

  function exportCsv() {
    downloadCsv(`khata-balances-${today()}.csv`, [
      ["Name", "Type", "Mobile", "Opening", "Total gave", "Total got", "Balance", "Status", "Last entry"],
      ...list.map((c) => [
        c.name, kindOf(c), formatPhone(c.phone), c.openingType === "payable" ? -c.openingBalance : c.openingBalance,
        c.gave, c.got, c.balance, c.balance > 0 ? "To get" : c.balance < 0 ? "To give" : "Settled", c.lastDate,
      ]),
    ]);
  }

  // A new person opens at once; when they were added to write an entry, with that form ready.
  // replace: Back then goes to the list and not to the empty form
  function handleAdd(data) {
    const id = addCustomer(uid, data);
    showDone(t("{0} added", data.name));
    navigate("/khata/" + id + (picking ? "?entry=" + picking : ""), { replace: true });
  }

  const openForm = () => setParams({ add: "1", ...(picking && { pick: picking }), ...(filter === "supplier" && { filter }) });
  const setFilter = (value) => setParams(value === "all" ? {} : { filter: value }, { replace: true });

  if (customers.loading || entries.loading) return <Loading text={t("Loading khata...")} />;

  const error = customers.error || entries.error;

  if (adding) {
    return (
      <div className="mx-auto max-w-lg">
        <Title text={t("Add person")} onClose={() => setParams(picking ? { pick: picking } : {}, { replace: true })} />
        <div className={cardClass}>
          <CustomerForm parties={customers.items} defaultKind={filter === "supplier" ? "supplier" : "customer"} submitLabel={t("Save")} onSubmit={handleAdd} />
        </div>
      </div>
    );
  }

  const query = picking ? "?entry=" + picking : filter === "due" ? "?entry=remind" : "";
  const moreOpen = more || Boolean(MORE_FILTERS[filter]);
  const pill = ([key, label]) => (
    <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key} className={pillClass(filter === key)}>
      {label}
      {key === "live" && entries.invites.length > 0 && <span className="ms-2"><LiveBadge>{entries.invites.length}</LiveBadge></span>}
    </button>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <CloudError error={error} />

      {picking ? (
        <Title text={picking === "gave" ? t("Who did you give to?") : t("Who did you get it from?")} onClose={() => setParams({}, { replace: true })} />
      ) : (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[26px] font-bold tracking-tight">{t("Khata")}</h2>
          {list.length > 0 && <button onClick={openForm} className={primaryButton}><Icon name="plus" /> {t("Add person")}</button>}
        </div>
      )}

      {!picking && <BalanceTotals list={list} filter={filter} />}

      {!picking && list.length > 0 && <Tip id="khata">{t("Tap a name to see everything between you and them.")}</Tip>}

      {list.length > 0 && (
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500 dark:text-slate-400" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass + " min-h-11 ps-11!"} placeholder={t("Search name or number")} aria-label={t("Search name or number")} />
        </div>
      )}

      {picking && list.length > 0 && (
        <button onClick={openForm} className={secondaryButton + " w-full"}><Icon name="plus" /> {t("Add person")}</button>
      )}

      {!picking && (list.length > 0 || entries.invites.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(FILTERS).map(pill)}
          <button onClick={() => setMore(!moreOpen)} disabled={Boolean(MORE_FILTERS[filter])} aria-expanded={moreOpen} className={pillClass(false)}>
            {t("More")} <Icon name="chevron" className={"text-sm transition " + (moreOpen ? "rotate-180" : "")} />
          </button>
          {moreOpen && (
            <>
              {Object.entries(MORE_FILTERS).map(pill)}
              <button onClick={exportCsv} className={pillClass(false)}><Icon name="download" /> {t("Download list")}</button>
            </>
          )}
        </div>
      )}

      {filter === "live" && !picking && entries.invites.map((s) => (
        <section key={s.docId} className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-100">
          {t("{0} invited you to keep a khata together", s.names[s.owner] || t("Someone"))}
          <button onClick={() => navigate("/join/" + s.docId)} className={primaryButton + " shrink-0"}>{t("Open")}</button>
        </section>
      ))}

      {filter === "due" && !picking && shown.length > 0 && <p className="text-sm text-slate-500 dark:text-slate-400">{t("Customers with a payment date. Tap one to send a reminder.")}</p>}

      {shown.length > 0 ? (
        <ul className={cardClass + " px-2 py-2"}>
          {shown.map((c) => (
            <li key={c.docId}>
              <PersonRow party={c} query={query} live={shared[c.docId]} waiting={waiting[c.docId]} disputed={disputed.has(c.docId)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={cardClass + " text-center"}>
          <p className="text-slate-600 dark:text-slate-300">
            {list.length === 0
              ? t("Your khata is empty. Add the first person you give to or take from.")
              : search.trim()
                ? t("Nobody found with this name or number.")
                : filter === "live"
                  ? t("No live khata yet. Open a customer, tap Live Khata and invite them. Then you both see the same khata.")
                  : filter === "due"
                    ? t("No payment dates set. Open a customer, tap Set date and choose a due date.")
                    : t("Nobody here right now.")}
          </p>
          {list.length === 0 && !error && <button onClick={openForm} className={primaryButton + " mt-4 w-full"}><Icon name="plus" /> {t("Add first person")}</button>}
          {list.length > 0 && search.trim() && <button onClick={() => setSearch("")} className={secondaryButton + " mt-4"}>{t("Clear search")}</button>}
        </div>
      )}
    </div>
  );
}

// The question of this screen, with a way out
function Title({ text, onClose }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[22px] font-bold tracking-tight">{text}</h2>
      <button onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2"}><Icon name="close" /></button>
    </div>
  );
}

export default KhataPage;
