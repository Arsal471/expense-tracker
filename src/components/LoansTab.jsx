import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Icon from "./Icon";
import LoanPerson from "./LoanPerson";
import { LoanSheet, PaySheet } from "./LoanSheet";
import { Total } from "./BalanceTotals";
import PayBackSheet from "./PayBackSheet";
import { SelectBar } from "./SelectBar";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../data/settings";
import * as store from "../data/expenses";
import { messageActions } from "../data/notify";
import { useKhata } from "../context/KhataContext";
import { useSelection } from "../hooks/useSelection";
import { useShowItem } from "../hooks/useShowItem";
import { useUserCollection } from "../hooks/useUserCollection";
import { cleanEntry } from "../utils/backup";
import { formatDate, formatMoney, getLoanPeople } from "../utils/helpers";
import { autoTitle, getLoans, loanMessage, loanTotals, SIDES, sortActive } from "../utils/loans";
import { getCustomerBalances } from "../utils/khata";
import { showDone, showNotice } from "../utils/notice";
import { cardClass, gaveButton, getButton, getTint, gotButton, headingClass, oweButton, oweTint } from "../constants/styles";
import { ask, listed } from "../utils/ask";
import { t } from "../i18n";
import Loading from "./Loading";
import Tip from "./Tip";

// 🤝 The Loans tab of the Personal page: who has your money (Lent) and whose money you have (Borrowed).
// Uses the same entries as the rest of that page (see utils/loans.js).
function LoansTab() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams(); // ?side=borrowed&show=<loan id> or &pay=<loan id> comes from a notification
  const uid = user.uid;
  const { items, loading } = useUserCollection(uid, "expenses");
  const customers = useUserCollection(uid, "customers"); // for names and phone numbers
  const khata = useKhata();
  const settings = useSettings(user);
  const side = params.get("side") === "borrowed" ? "borrowed" : "lent"; // which list is on the screen
  const [opened, setSheet] = useState(null); // null | { add: "lent" | "borrowed" } | { edit: loan } | { payBack: side, key? } | { pay: loan, side }. key = only this person's loans
  const show = params.get("show");
  const [tapped, setTapped] = useState(null); // { group, show }: the person that is open. A new ?show= counts more than an older tap

  // docId is only for reading; saving an entry back (Undo) must not store it
  // eslint-disable-next-line no-unused-vars
  const entries = useMemo(() => items.map(({ docId, ...e }) => cleanEntry(e)), [items]);
  const all = useMemo(() => ({ lent: getLoans(entries, "lent"), borrowed: getLoans(entries, "borrowed") }), [entries]);
  const loans = all[side];
  const toPay = loans.find((l) => !l.settled && String(l.id) === params.get("pay"));
  const sheet = opened || (toPay ? { pay: toPay, side } : null);

  function close() {
    setSheet(null);
    if (params.has("pay")) setParams({ view: "loans", side }, { replace: true });
  }

  // names to pick from: people with loans first, then everyone in the khata, each name once
  const people = useMemo(() => {
    const names = new Map();
    [...getLoanPeople(entries).map((p) => p.name), ...customers.items.map((c) => c.name.trim())].forEach((name) => {
      const key = name.toLowerCase();
      if (name && name.length <= 30 && !names.has(key)) names.set(key, name);
    });
    return [...names.values()];
  }, [entries, customers.items]);
  const khataPeople = useMemo(() => getCustomerBalances(customers.items, khata.items).sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance)), [customers.items, khata.items]);
  const active = sortActive(loans);
  const history = loans.filter((l) => l.settled).sort((a, b) => b.settledOn.localeCompare(a.settledOn));
  const selection = useSelection([...active, ...history].map((l) => l.id));
  const totals = loanTotals(loans);
  const lent = side === "lent";
  const shown = loans.find((l) => String(l.id) === show);
  const openGroup = tapped && tapped.show === show ? tapped.group : shown ? groupId(shown) : null;

  // 💬 WhatsApp / SMS buttons to tell the person, if someone with this name is in the khata with a number
  function tell(event, side, person, amount, date, left) {
    const party = customers.items.find((c) => c.phone && c.name.trim().toLowerCase() === person.trim().toLowerCase());
    if (!party) return [];
    const text = loanMessage({ event, side, name: party.name, amount: formatMoney(amount), date: formatDate(date), left: formatMoney(left), from: settings.businessName });
    return messageActions(uid, { phone: party.phone, text, name: party.name, event, amount });
  }

  useShowItem(!loading);

  function handleAdd(data) {
    const kind = sheet.add;
    const undo = addWithUndo(uid, data);
    close();
    if (kind !== side) setParams({ view: "loans", side: kind }, { replace: true }); // so the new loan is in sight
    navigator.vibrate?.(30);
    const actions = tell("loan", kind, data.category, data.amount, data.date, data.amount);
    showDone(actions.length ? t("Loan added. Tell {0}:", data.category) : t("Loan added"), [...actions, undo]);
  }

  function handlePay({ amount, date }) {
    const { pay: loan, side: kind } = sheet;
    const type = SIDES[kind].payment;
    const undo = addWithUndo(uid, { type, category: loan.person, title: autoTitle(type, loan.person), amount, date, loanId: loan.id });
    close();
    if (kind !== side) setParams({ view: "loans", side: kind }, { replace: true });
    navigator.vibrate?.(30);
    const left = loan.left - amount;
    showDone(
      left > 0 ? t("Saved. {0} is left with {1}.", formatMoney(left), loan.person) : t("Loan with {0} is settled. It is under Settled loans now.", loan.person),
      [...tell("loanPayment", kind, loan.person, amount, date, left), undo],
    );
  }

  function handleEdit(data) {
    store.updateEntry(uid, sheet.edit.id, data);
    close();
    showDone(t("Changes saved"));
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

  // one line for each person. While choosing rows, one line for each loan
  const loanList = (list) => (
    <ul className={cardClass + " mt-3 divide-y divide-slate-200 px-1.5! py-1! dark:divide-slate-800"}>
      {(selection.on ? list.map((l) => [l]) : byPerson(list)).map((group) => {
        const id = groupId(group[0]);
        return (
          <LoanPerson
            key={selection.on ? group[0].id : id}
            side={side}
            loans={group}
            selection={selection}
            open={openGroup === id}
            onToggle={() => setTapped({ group: openGroup === id ? null : id, show })}
            onPay={() => setSheet(group.length > 1 ? { payBack: side, key: group[0].key } : { pay: group[0], side })}
            onEdit={(l) => setSheet({ edit: l })}
            onDeletePayment={async (entry) => {
              if (await ask({ text: t("Delete this payment of {0}?", formatMoney(entry.amount)), detail: entry.category })) remove([entry], t("Payment deleted"));
            }}
          />
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-4">
      {/* 💰 Both totals. A tap shows that list */}
      <div className="grid grid-cols-2 gap-2.5" onClick={selection.stop}>
        <Total to="/personal?view=loans" on={lent} icon="down" label={t("You will get")} amount={loanTotals(all.lent).left} color={getTint} note={countPeople(all.lent, true)} />
        <Total to="/personal?view=loans&side=borrowed" on={!lent} icon="up" label={t("You will give")} amount={loanTotals(all.borrowed).left} color={oweTint} note={countPeople(all.borrowed, false)} />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button onClick={() => setSheet({ add: "lent" })} className={gaveButton}><Icon name="up" /> {t("I gave a loan")}</button>
        <button onClick={() => setSheet({ add: "borrowed" })} className={gotButton}><Icon name="down" /> {t("I took a loan")}</button>
        <button onClick={() => setSheet({ payBack: "lent" })} className={getButton}><Icon name="down" /> {t("Got money back")}</button>
        <button onClick={() => setSheet({ payBack: "borrowed" })} className={oweButton}><Icon name="up" /> {t("Pay back")}</button>
      </div>

      {(all.lent.length > 0 || all.borrowed.length > 0) && <Tip id="loans">{t("Paid only a part? Tap Got money back or Pay back and write just that amount.")}</Tip>}

      {sheet?.payBack && (
        <PayBackSheet
          side={sheet.payBack}
          onePerson={Boolean(sheet.key)}
          loans={sortActive(all[sheet.payBack]).filter((l) => !sheet.key || l.key === sheet.key)}
          khata={sheet.key ? [] : khataPeople.filter((c) => (sheet.payBack === "lent" ? c.balance > 0 : c.balance < 0))}
          onPick={(loan) => setSheet({ pay: loan, side: sheet.payBack })}
          onClose={close}
        />
      )}
      {sheet?.add && <LoanSheet side={sheet.add} people={people} onSubmit={handleAdd} onClose={close} />}
      {sheet?.edit && <LoanSheet side={side} loan={sheet.edit} people={people} onSubmit={handleEdit} onDelete={() => { close(); handleDelete(sheet.edit); }} onClose={close} />}
      {sheet?.pay && <PaySheet side={sheet.side} loan={sheet.pay} onSubmit={handlePay} onClose={close} />}

      <section>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 className={headingClass}>{lent ? t("They have to pay you") : t("You have to pay them")} ({active.length})</h2>
          {!selection.on && <SelectBar selection={selection} />}
        </div>
        {selection.on && <SelectBar selection={selection} onDelete={handleDeleteMany} />}
        {totals.total > 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lent
              ? t("Lent {0}, received back {1}", formatMoney(totals.total), formatMoney(totals.paid))
              : t("Borrowed {0}, paid back {1}", formatMoney(totals.total), formatMoney(totals.paid))}
          </p>
        )}
        {active.length > 0 ? loanList(active) : (
          <p className={cardClass + " mt-3 text-center text-slate-600 dark:text-slate-300"}>
            {lent ? t("Nobody has to pay you back right now. If you gave someone money, tap I gave a loan.") : t("You don't have to pay anyone back right now. If you took money from someone, tap I took a loan.")}
          </p>
        )}
      </section>

      {history.length > 0 && (
        <details open={selection.on || undefined}>
          <summary className="min-h-11 cursor-pointer content-center text-lg font-bold">{t("Settled loans ({0})", history.length)}</summary>
          {loanList(history)}
        </details>
      )}
    </div>
  );
}

// Open and settled loans of a person are two groups
const groupId = (loan) => (loan.settled ? "settled " : "open ") + loan.key;

// The loans of each person together, in the order of the list
function byPerson(loans) {
  const groups = new Map();
  loans.forEach((l) => groups.set(l.key, [...(groups.get(l.key) || []), l]));
  return [...groups.values()];
}

// Saves a new entry and returns the Undo button for it
function addWithUndo(uid, data) {
  const id = Date.now();
  store.addEntry(uid, { id, ...data });
  return { label: t("Undo"), onClick: () => store.deleteEntry(uid, id) };
}

// "From 2 people": how many people still have something open in this list
function countPeople(loans, lent) {
  const n = new Set(loans.filter((l) => !l.settled).map((l) => l.key)).size;
  if (n === 0) return t("Nobody yet");
  if (n === 1) return lent ? t("From 1 person") : t("To 1 person");
  return lent ? t("From {0} people", n) : t("To {0} people", n);
}

export default LoansTab;
