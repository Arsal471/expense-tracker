import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CloudError from "../components/CloudError";
import Icon from "../components/Icon";
import LoanCard from "../components/LoanCard";
import LoanForm from "../components/LoanForm";
import { SelectBar } from "../components/SelectBar";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../data/settings";
import * as store from "../data/expenses";
import { messageActions } from "../data/notify";
import { useSelection } from "../hooks/useSelection";
import { useShowItem } from "../hooks/useShowItem";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { formatDate, formatMoney, getLoanPeople } from "../utils/helpers";
import { autoTitle, getLoans, loanMessage, loanTotals, SIDES, sortActive } from "../utils/loans";
import { showDone, showNotice } from "../utils/notice";
import { cardClass, headingClass, pillClass, primaryButton } from "../constants/styles";
import { ask, listed } from "../utils/ask";
import { t } from "../i18n";
import Loading from "../components/Loading";

// 🤝 Loans: who has your money (Lent) and whose money you have (Borrowed).
// Uses the same entries as the Personal page (see utils/loans.js).
function LoansPage() {
  const { user } = useAuth();
  const [params] = useSearchParams(); // ?side=borrowed&show=<loan id> comes from a notification
  const uid = user.uid;
  const { items, loading, error } = useUserCollection(uid, "expenses");
  const customers = useUserCollection(uid, "customers"); // only for phone numbers
  const settings = useSettings(user);
  const [side, setSide] = useState(() => (params.get("side") === "borrowed" ? "borrowed" : "lent"));
  const [adding, setAdding] = useState(false);

  // docId is only for reading; saving an entry back (Undo) must not store it
  // eslint-disable-next-line no-unused-vars
  const entries = useMemo(() => items.map(({ docId, ...e }) => cleanEntry(e)), [items]);
  const loans = useMemo(() => getLoans(entries, side), [entries, side]);
  const people = useMemo(() => getLoanPeople(entries).map((p) => p.name), [entries]);
  const active = sortActive(loans);
  const history = loans.filter((l) => l.settled).sort((a, b) => b.settledOn.localeCompare(a.settledOn));
  const selection = useSelection([...active, ...history].map((l) => l.id));
  const totals = loanTotals(loans);
  const lent = side === "lent";

  // 💬 WhatsApp / SMS buttons to tell the person, if someone with this name is in the khata with a number
  function tell(event, person, amount, date, left) {
    const party = customers.items.find((c) => c.phone && c.name.trim().toLowerCase() === person.trim().toLowerCase());
    if (!party) return [];
    const text = loanMessage({ event, side, name: party.name, amount: formatMoney(amount), date: formatDate(date), left: formatMoney(left), from: settings.businessName });
    return messageActions(uid, { phone: party.phone, text, name: party.name, event, amount });
  }

  useShowItem(!loading);

  function handleAdd(data) {
    store.addEntry(uid, { id: Date.now(), ...data });
    setAdding(false);
    navigator.vibrate?.(30);
    const actions = tell("loan", data.category, data.amount, data.date, data.amount);
    if (actions.length) showNotice({ tone: "success", text: t("Saved. Tell {0}:", data.category), seconds: 12, actions });
    else showDone(t("Loan added"));
  }

  function handlePay(loan, { amount, date }) {
    const type = SIDES[side].payment;
    store.addEntry(uid, { id: Date.now(), type, category: loan.person, title: autoTitle(type, loan.person), amount, date, loanId: loan.id });
    navigator.vibrate?.(30);
    const left = loan.left - amount;
    showNotice({
      tone: "success",
      text: left > 0 ? t("Saved. {0} is left with {1}.", formatMoney(left), loan.person) : t("Loan with {0} is settled. It is in the history now.", loan.person),
      actions: tell("loanPayment", loan.person, amount, date, left),
      seconds: 12,
    });
  }

  // Deletes at once and offers Undo, like the other pages
  function remove(list, text) {
    store.clearEntries(uid, list);
    showNotice({ text, action: { label: t("Undo"), onClick: () => store.importEntries(uid, list) } });
  }

  // Payments made for this loan go with it, otherwise they would count as money from nowhere.
  // A payment shared with another loan (old entries without a loanId) stays.
  async function handleDelete(loan) {
    const own = loan.payments.filter((p) => p.amount === p.entry.amount).map((p) => p.entry);
    const question = own.length > 0
      ? t("Delete this loan of {0} and its payments?", formatMoney(loan.amount))
      : t("Delete this loan of {0}?", formatMoney(loan.amount));
    if (await ask({ text: question, detail: [loan.person, loan.note].filter(Boolean).join(" · ") })) remove([loan.entry, ...own], t("Loan deleted"));
  }

  async function handleDeleteMany() {
    const chosen = loans.filter((l) => selection.picked.includes(l.id));
    // how much of each payment belongs to the chosen loans: only a payment that is fully theirs goes too
    const parts = new Map();
    chosen.forEach((l) => l.payments.forEach((p) => parts.set(p.entry, (parts.get(p.entry) || 0) + p.amount)));
    const own = [...parts].filter(([entry, amount]) => amount === entry.amount).map(([entry]) => entry);
    const question = own.length > 0 ? t("Delete the selected loans ({0}) and their payments?", chosen.length) : t("Delete the selected loans ({0})?", chosen.length);
    if (!(await ask({ text: question, detail: listed(chosen.map((l) => `${l.person} ${formatMoney(l.amount)}`)) }))) return;
    remove([...chosen.map((l) => l.entry), ...own], t("Loans deleted ({0})", chosen.length));
    selection.stop();
  }

  if (loading) {
    return <Loading text={t("Loading your data...")} />;
  }

  const cards = (list) => (
    <ul className="mt-3 grid gap-3 lg:grid-cols-2 lg:items-start">
      {list.map((loan) => (
        <LoanCard
          key={loan.id}
          side={side}
          loan={loan}
          people={people}
          selection={selection}
          onPay={handlePay}
          onEdit={(l, data) => {
            store.updateEntry(uid, l.id, data);
            showDone(t("Changes saved"));
          }}
          onDelete={handleDelete}
          onDeletePayment={async (entry) => {
            if (await ask({ text: t("Delete this payment of {0}?", formatMoney(entry.amount)), detail: entry.category })) remove([entry], t("Payment deleted"));
          }}
        />
      ))}
    </ul>
  );

  return (
    <>
      <CloudError error={error} />

      <div className="flex gap-2">
        {["lent", "borrowed"].map((s) => (
          <button key={s} onClick={() => { setSide(s); setAdding(false); selection.stop(); }} aria-pressed={side === s} className={pillClass(side === s)}>
            {s === "lent" ? t("Lent") : t("Borrowed")}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[15px] text-slate-500 dark:text-slate-400">{lent ? t("Still to get") : t("Still to pay back")}</p>
          <p className="text-5xl leading-tight font-extrabold tracking-tighter">{formatMoney(totals.left)}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lent
              ? t("Lent {0}, received back {1}", formatMoney(totals.total), formatMoney(totals.paid))
              : t("Borrowed {0}, paid back {1}", formatMoney(totals.total), formatMoney(totals.paid))}
          </p>
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)} className={primaryButton}>
            <Icon name="plus" /> {lent ? t("Lend money") : t("Borrow money")}
          </button>
        )}
      </div>

      {adding && (
        <section className={cardClass + " mt-5 max-w-lg"}>
          <h2 className="mb-4 text-lg font-bold">{lent ? t("Lend money") : t("Borrow money")}</h2>
          <LoanForm key={side} side={side} people={people} onSubmit={handleAdd} onCancel={() => setAdding(false)} />
        </section>
      )}

      <h2 className={headingClass + " mt-8"}>{lent ? t("Lent list") : t("Borrowed list")} ({active.length})</h2>
      <SelectBar selection={selection} onDelete={handleDeleteMany} />
      {active.length > 0 ? cards(active) : (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {lent ? t("Nobody owes you a loan right now.") : t("You don't owe anyone a loan right now.")}
        </p>
      )}

      {history.length > 0 && (
        <details className="mt-8" open={selection.on || undefined}>
          <summary className={headingClass + " cursor-pointer"}>{t("Settled loans ({0})", history.length)}</summary>
          {cards(history)}
        </details>
      )}
    </>
  );
}

export default LoansPage;
