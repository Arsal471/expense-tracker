import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import EntryRow from "../components/EntryRow";
import EntrySheet from "../components/EntrySheet";
import NoteSheet from "../components/NoteSheet";
import ReminderPanel, { DueDateSheet } from "../components/ReminderPanel";
import { LedgerFilter, LiveBadge, LiveMenu, MoreMenu, QuickActions } from "../components/KhataActions";
import SharePanel, { LinkReply } from "../components/SharePanel";
import { useSettings } from "../data/settings";
import { removeLinks, useLinkReplies, useLinks } from "../data/links";
import TogetherPanel from "../components/TogetherPanel";
import { EntryApproval } from "../components/EntryApproval";
import { useShowItem } from "../hooks/useShowItem";
import { useSharedKhata } from "../hooks/useSharedKhata";
import { logNotification, messageActions } from "../data/notify";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addKhataEntry, updateKhataEntry, deleteKhataEntry, restoreCustomer, updateCustomer, deleteCustomer, hideCustomer, saveAttachment, deleteAttachment } from "../data/khata";
import { counts, formatPhone, getCustomerBalances, getLedger, payRecord, openingSigned, PARTY, kindOf, receiptMessage, whatsAppLink } from "../utils/khata";
import { daysLate, formatMoney, formatDate } from "../utils/helpers";
import { SORTS, viewLedger } from "../utils/ledgerView";
import { cancelShare, endShare } from "../data/shares";
import { linkUrl } from "../utils/links";
import { makeFile } from "../utils/makeFile";
import { showDone, showNotice } from "../utils/notice";
import { amountClass, cardClass, gaveButton, gotButton, headingClass, iconButton } from "../constants/styles";
import Icon from "../components/Icon";
import { ask } from "../utils/ask";
import { t, ltr } from "../i18n";
import Loading from "../components/Loading";
import Tip from "../components/Tip";

// 📖 One customer's ledger: give udhaar, receive payment, reminders, PDF
function CustomerPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useKhata();
  const together = useSharedKhata();
  const reminders = useUserCollection(uid, "reminders");
  const settings = useSettings(user);
  const links = useLinks(uid);
  const replies = useLinkReplies(uid);

  // /khata/<id>?entry=gave (or got / remind) opens that form straight away
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState(() => {
    const entry = params.get("entry");
    return ["gave", "got", "remind"].includes(entry) ? entry : null;
  }); // null | "gave" | "got" | "more" | "edit" | "note" | "remind" | "date" | "live" | "share" | "together"
  const [editing, setEditing] = useState(null); // the entry whose note is being changed (mode "note")
  const [opened, setOpened] = useState(() => params.get("show")); // the entry whose buttons are shown
  const [exporting, setExporting] = useState(false);
  const [tool, setTool] = useState(null); // null | "search" | "sort": what is open above the entries
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");

  const customer = useMemo(() => {
    const c = customers.items.find((x) => x.docId === id);
    return c ? getCustomerBalances([c], entries.items)[0] : null;
  }, [customers.items, entries.items, id]);

  const ledger = useMemo(() => (customer ? getLedger(customer, entries.items) : []), [customer, entries.items]);
  const shown = useMemo(() => {
    const names = PARTY[kindOf(customer)];
    const label = (e) => [e.note || t(e.type === "gave" ? names.gaveNote : names.gotNote), e.method && t(e.method)].filter(Boolean).join(" ");
    return viewLedger(ledger, { search, sort, label });
  }, [customer, ledger, search, sort]);
  const history = useMemo(
    () => reminders.items.filter((r) => r.customerId === id).sort((a, b) => b.createdAt - a.createdAt),
    [reminders.items, id],
  );

  useShowItem(!customers.loading && !entries.loading && !settings.loading);

  // 👇 These panels open in the page: bring them up on a phone
  const toolsRef = useRef(null);
  const loading = customers.loading || entries.loading || settings.loading;
  useEffect(() => {
    if (!loading && ["edit", "live", "share", "together"].includes(mode)) toolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [mode, loading]);

  if (loading) {
    return <Loading />;
  }
  if (!customer) {
    return (
      <div className={cardClass + " text-center"}>
        <p className="text-slate-500 dark:text-slate-400">{t("Customer not found.")}</p>
        <Link to="/khata" className="mt-3 inline-block text-indigo-600 hover:underline">{t("Back to Khata")}</Link>
      </div>
    );
  }

  const bal = customer.balance;
  const opening = openingSigned(customer);
  const words = PARTY[kindOf(customer)];
  const businessName = settings.businessName;
  const isCustomer = kindOf(customer) === "customer";
  const tokens = links.items.filter((l) => l.customerId === id).map((l) => l.docId);
  const reply = replies.items.find((r) => tokens.includes(r.docId));
  const share = entries.groups.find((g) => g.share.parties[uid] === id && g.share.state !== "ended")?.share;
  const live = share?.state === "live" ? share : null; // both keep this khata now
  const removed = live ? entries.removed.filter((e) => e.customerId === id) : [];
  const record = isCustomer ? payRecord(customer, entries.items) : null;
  const due = customer.dueDate && bal > 0 ? customer.dueDate : "";

  function close() {
    setMode(null);
    setEditing(null);
    if (params.has("entry")) setParams({}, { replace: true }); // so a refresh doesn't open the form again
  }

  function openForm(type) {
    setMode(type);
    setEditing(null);
  }

  function openEdit(entry) {
    setMode("note");
    setEditing(entry);
  }

  // A saved entry keeps its amount, date and direction. Only what it was for can change
  function handleNote(note) {
    const entry = editing;
    close();
    if (note === ((entry.change || entry).note || "")) return;
    if (entry.shareId) {
      together.edit(entry, note);
      return showDone(t("Sent to {0}. It counts after they accept it.", customer.name));
    }
    updateKhataEntry(uid, entry.docId, { note });
    showDone(t("Changes saved"));
  }

  // form comes checked from EntrySheet
  function handleSave(type, { amount, date, note, method, receipt }) {
    const entry = { type, amount, date, note, method: type === words.methodOn ? method : "" };
    // the due date is kept with the payment, for the payment record
    const dueDate = type === "got" && isCustomer && bal > 0 ? customer.dueDate || "" : "";
    navigator.vibrate?.(30);
    close();

    if (live) {
      const undo = together.add(live, { ...entry, dueDate }, receipt);
      return showDone(t("Sent to {0}. It counts after they accept it.", customer.name), [{ label: t("Undo"), onClick: undo }]);
    }

    const data = { ...entry, attachmentId: receipt ? saveAttachment(uid, receipt) : "" };
    const newId = addKhataEntry(uid, { ...data, customerId: customer.docId, dueDate });
    const allPaid = dueDate && amount >= bal; // so nothing is due any more
    if (allPaid) updateCustomer(uid, customer.docId, { dueDate: "" });
    const undo = () => {
      deleteKhataEntry(uid, newId);
      if (data.attachmentId) deleteAttachment(uid, data.attachmentId);
      if (allPaid) updateCustomer(uid, customer.docId, { dueDate });
    };
    const send = messageActions(uid, { phone: customer.phone, text: receiptText(data, bal + (type === "gave" ? amount : -amount)), name: customer.name, customerId: customer.docId, event: "add", amount });
    showDone(send.length ? t("Entry added. Send receipt:") : t("Entry added"), [...send, { label: t("Undo"), onClick: undo }]);
  }

  // The receipt for this entry, for WhatsApp or SMS
  function receiptText(entry, balance) {
    return receiptMessage({ party: customer, entry, balance, businessName, paymentDetails: settings.paymentDetails, link: tokens[0] && linkUrl(tokens[0]) });
  }

  // Only when nothing is owed by either side. In a khata kept together nothing may wait for an answer either
  async function handleDelete() {
    const refuse = (text) => showNotice({ tone: "error", important: true, text });
    if (bal !== 0) return refuse(t("{0} cannot be deleted: {1} is still open. The khata must be zero first.", customer.name, formatMoney(Math.abs(bal))));
    if (ledger.some((e) => e.approval === "pending")) return refuse(t("{0} cannot be deleted: some entries still wait for an answer.", customer.name));
    const detail = live ? t("The khata together stops. {0} keeps their own copy.", customer.name) : ledger.length > 0 ? t("The old entries stay in the cashbook and reports.") : "";
    if (!(await ask({ text: t("Delete {0}?", customer.name), detail }))) return;
    if (share) {
      try {
        await (live ? endShare(uid, share.docId) : cancelShare(share.docId));
      } catch (err) {
        console.error("Shared khata:", err);
        return refuse(t("This needs internet. Check your connection and try again."));
      }
    }
    const saved = customers.items.find((c) => c.docId === customer.docId);
    const keep = entries.items.some((e) => e.customerId === customer.docId) || removed.length > 0;
    if (keep) hideCustomer(uid, customer.docId);
    else deleteCustomer(uid, customer.docId);
    navigate("/khata");
    showNotice({
      text: t("{0} deleted", customer.name),
      action: live ? undefined : { label: t("Undo"), onClick: () => (keep ? hideCustomer(uid, customer.docId, false) : restoreCustomer(uid, saved)) },
      onExpire: () => tokens.length && removeLinks(tokens).catch((err) => console.error("Link:", err)),
    });
  }

  // Closing the search shows all entries again
  function changeTool(next) {
    if (tool === "search") setSearch("");
    setTool(next);
  }

  async function handlePdf() {
    setExporting(true);
    await makeFile(async () => {
      const { downloadLedger } = await import("../utils/ledgerPdf");
      downloadLedger({ customer, ledger, businessName, email: user.email, words });
    });
    setExporting(false);
  }

  const inPage = ["edit", "live", "share", "together"].includes(mode);
  const lateDays = due ? daysLate(due) : 0;
  // from the "More" menu: the menu closes first
  const pick = (action) => () => { close(); action(); };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* 👤 Person + balance */}
      <div>
        <div className="-ms-3 flex items-center gap-1">
          <Link to="/khata" aria-label={t("Back to Khata")} className={iconButton}><Icon name="back" /></Link>
          <h2 className="min-w-0 flex-1 truncate text-[22px] font-bold tracking-tight">{customer.name}</h2>
          <button onClick={() => setMode("more")} className="min-h-11 shrink-0 rounded-xl px-3 font-semibold text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800">
            <Icon name="menu" /> {t("More")}
          </button>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          {[ltr(formatPhone(customer.phone)), customer.address, customer.notes].filter(Boolean).join(t(", "))}
          {share && <button onClick={() => setMode("live")} className="min-h-9"><LiveBadge>{t("Live Khata")}: {live ? t("On") : t("Invited")}</LiveBadge></button>}
        </p>
      </div>

      <section className={cardClass}>
        <p className="font-medium">{bal > 0 ? t("{0} owes you", customer.name) : bal < 0 ? t("You owe {0}", customer.name) : t("All settled")}</p>
        <p className={amountClass + (bal > 0 ? "text-emerald-600 dark:text-emerald-400" : bal < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
          {formatMoney(Math.abs(bal))}
        </p>
        {due && (
          <p className={"mt-1 text-sm font-semibold " + (lateDays > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
            <Icon name="calendar" /> {lateDays > 0 ? t("{0}, was due {1}", lateDays === 1 ? t("1 day late") : t("{0} days late", lateDays), formatDate(due)) : lateDays === 0 ? t("Due today") : t("Pays by {0}", formatDate(due))}
          </p>
        )}
      </section>

      {customer.deletedAt ? (
        <div className={cardClass + " flex flex-wrap items-center justify-between gap-3"}>
          <p className="text-slate-600 dark:text-slate-300">{t("This person was deleted. The old entries are kept.")}</p>
          <button onClick={() => hideCustomer(uid, customer.docId, false)} className="min-h-11 font-semibold text-indigo-600 dark:text-indigo-300">{t("Bring back")}</button>
        </div>
      ) : (
      <div className="grid grid-cols-2 gap-3">
        {["gave", "got"].map((type) => (
          <button key={type} onClick={() => openForm(type)} className={type === "gave" ? gaveButton : gotButton}>
            <Icon name={type === "gave" ? "up" : "down"} /> {t(words[type + "Say"])}
          </button>
        ))}
      </div>
      )}

      <QuickActions customer={customer} balance={bal} isCustomer={isCustomer} onRemind={() => setMode("remind")} onDate={() => setMode("date")} onPdf={handlePdf} exporting={exporting} />

      {ledger.length > 0 && <Tip id="entry">{t("Tap an entry to send its receipt or change what it was for.")}</Tip>}

      {reply && <LinkReply name={customer.name} reply={reply} balance={bal} />}

      {mode === "more" && (
        <MoreMenu
          onClose={close}
          options={[
            { icon: "edit", title: t("Edit person"), text: t("Name, number, address"), onClick: () => setMode("edit") },
            { icon: "user", title: t("Live Khata"), text: t("They see this khata too"), badge: live ? t("On") : share?.state === "open" ? t("Invited") : t("New"), onClick: () => setMode("live") },
            ledger.length > 0 && { icon: "search", title: t("Search entries"), onClick: pick(() => changeTool("search")) },
            ledger.length > 0 && { icon: "sort", title: t("Sort entries"), text: t(SORTS[sort]), onClick: pick(() => changeTool("sort")) },
            !customer.deletedAt && { icon: "trash", danger: true, title: t("Delete {0}", customer.name), text: t("Only when the khata is zero"), onClick: pick(handleDelete) },
          ].filter(Boolean)}
        />
      )}
      {mode === "date" && <DueDateSheet uid={uid} customer={customer} onClose={close} />}
      {mode === "remind" && <ReminderPanel uid={uid} customer={customer} balance={bal} settings={settings} history={history} onClose={close} />}
      {(mode === "gave" || mode === "got") && (
        <EntrySheet key={mode} name={customer.name} words={words} type={mode} balance={bal} waits={Boolean(live)} onSave={handleSave} onClose={close} />
      )}
      {mode === "note" && <NoteSheet entry={editing} name={customer.name} words={words} waits={Boolean(editing.shareId)} onSave={handleNote} onClose={close} />}

      <div ref={toolsRef} className={inPage ? "scroll-mt-4" : "hidden"}>
      {mode === "live" && (
        <LiveMenu
          onClose={close}
          options={[
            {
              icon: "user",
              title: live ? t("Khata together (on)") : share?.state === "open" ? t("Khata together (invited)") : t("Keep khata together"),
              text: t("You both add entries, and each one counts after the other accepts it."),
              onClick: () => setMode("together"),
            },
            isCustomer && {
              icon: "link",
              title: tokens.length ? t("Customer link (on)") : t("Customer link"),
              text: t("They only look at their khata, without logging in."),
              onClick: () => setMode("share"),
            },
          ].filter(Boolean)}
        />
      )}

      {mode === "share" && (
        <SharePanel uid={uid} customer={customer} entries={entries.items} settings={settings} tokens={tokens} onClose={close} />
      )}

      {mode === "together" && (
        <TogetherPanel uid={uid} customer={customer} entries={entries.items} settings={settings} share={share} onClose={close} />
      )}

      {/* ✏️ Edit customer */}
      {mode === "edit" && (
        <section className={cardClass}>
          <h3 className="mb-3 text-lg font-bold">{t("Edit person")}</h3>
          <CustomerForm
            initial={customer}
            lockOpening={Boolean(live)}
            parties={customers.items}
            submitLabel={t("Save changes")}
            onCancel={close}
            onSubmit={(data) => {
              updateCustomer(uid, customer.docId, data);
              close();
              showDone(t("Changes saved"));
            }}
          />
        </section>
      )}

      </div>

      {/* 📜 Ledger */}
      <section>
        <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
          <h3 className={headingClass}>{t("Entries")} ({shown.length})</h3>
          {tool && <button onClick={() => changeTool(null)} className="min-h-11 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><Icon name="close" /> {tool === "search" ? t("Close search") : t("Close")}</button>}
        </div>
        {ledger.length > 0 && <div className="mb-3 empty:hidden"><LedgerFilter tool={tool} search={search} setSearch={setSearch} sort={sort} setSort={setSort} sorts={SORTS} /></div>}
        {ledger.length === 0 ? (
          <p className={cardClass + " text-center text-slate-600 dark:text-slate-300"}>{isCustomer ? t("No entries yet. Tap You gave or You got to write the first one.") : t("No entries yet. Tap You paid or You bought to write the first one.")}</p>
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t("Nothing matches.")}</p>
        ) : (
          <ul className={cardClass + " px-2 py-2"}>
            {shown.map((e) => (
              <EntryRow
                key={e.docId}
                uid={uid}
                entry={e}
                name={customer.name}
                words={words}
                open={opened === e.docId}
                onToggle={() => setOpened(opened === e.docId ? null : e.docId)}
                receipt={counts(e) && customer.phone ? { href: whatsAppLink(customer.phone, receiptText(e, bal)), onClick: () => logNotification(uid, { name: customer.name, customerId: customer.docId, entryId: e.docId, event: "receipt", amount: e.amount, channel: "whatsapp" }) } : null}
                onEdit={() => openEdit(e)}
              />
            ))}
          </ul>
        )}
        {removed.length > 0 && (
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-slate-500 dark:text-slate-400">{t("Deleted entries ({0})", removed.length)}</summary>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {removed.map((e) => (
                <li key={e.docId} className="py-3">
                  <p className="flex justify-between gap-3 text-slate-500 dark:text-slate-400">
                    <s>{[e.note || t(e.type === "gave" ? words.gaveNote : words.gotNote), formatDate(e.date)].join(" · ")}</s>
                    <s className="whitespace-nowrap tabular-nums">{formatMoney(e.amount)}</s>
                  </p>
                  <EntryApproval entry={e} name={customer.name} words={words} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* 🧮 How the balance comes together */}
      <details className={cardClass + " py-2"}>
        <summary className="min-h-11 cursor-pointer content-center font-semibold">{t("Totals")}</summary>
        <dl className="mt-2 space-y-2 pb-2">
          {[
            [opening > 0 ? t("Opening (to get)") : opening < 0 ? t("Opening (to give)") : t("Opening"), formatMoney(Math.abs(opening))],
            [t(words.gaveShort), formatMoney(customer.gave)],
            [t(words.gotShort), formatMoney(customer.got)],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {record && (record.days !== null || record.withDue > 0) && (
          <p className="pb-2 text-sm text-slate-500 dark:text-slate-400">
            {[
              record.days !== null && (record.days < 1 ? t("Usually pays the same day") : record.days === 1 ? t("Usually pays in about 1 day") : t("Usually pays in about {0} days", record.days)),
              record.withDue > 0 && t("Payments on time: {0} of {1}", record.onTime, record.withDue),
            ].filter(Boolean).join(" · ")}
          </p>
        )}
      </details>
    </div>
  );
}

export default CustomerPage;
