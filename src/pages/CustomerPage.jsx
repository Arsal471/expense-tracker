import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import ReminderPanel from "../components/ReminderPanel";
import { LedgerFilter, LedgerTools, LiveMenu, QuickActions } from "../components/KhataActions";
import SharePanel, { LinkReply } from "../components/SharePanel";
import { AttachmentPicker, AttachmentButton } from "../components/Attachment";
import { useSettings } from "../data/settings";
import { removeLinks, useLinkReplies, useLinks } from "../data/links";
import TogetherPanel from "../components/TogetherPanel";
import { EntryApproval } from "../components/EntryApproval";
import { SelectBar, SelectBox } from "../components/SelectBar";
import { useSelection } from "../hooks/useSelection";
import { useShowItem } from "../hooks/useShowItem";
import { useSharedKhata } from "../hooks/useSharedKhata";
import { logNotification, messageActions } from "../data/notify";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addKhataEntry, asOwnEntry, updateKhataEntry, deleteKhataEntry, deleteKhataEntries, restoreKhataEntry, restoreKhataEntries, updateCustomer, deleteCustomer, saveAttachment, deleteAttachment } from "../data/khata";
import { counts, formatPhone, getCustomerBalances, getLedger, payRecord, openingSigned, PAYMENT_METHODS, PARTY, kindOf, balanceText, receiptMessage, whatsAppLink } from "../utils/khata";
import { formatMoney, formatDate, today } from "../utils/helpers";
import { SORTS, viewLedger } from "../utils/ledgerView";
import { linkUrl } from "../utils/links";
import { showDone, showNotice } from "../utils/notice";
import { cardClass, gaveButton, gotButton, headingClass, iconButton, inputClass, labelClass, pillClass, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "../components/Icon";
import { currencyMark } from "../utils/currency";
import { ask, listed } from "../utils/ask";
import { t, ltr } from "../i18n";
import Loading from "../components/Loading";

// Which entries can be chosen to delete together: not the other person's new ones, nor those already asked for
const canDelete = (e) => !e.shareId || (e.counted ? !(e.removing && e.approval === "pending") : e.mine);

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
  }); // null | "gave" | "got" | "edit" | "remind" | "live" | "share" | "together"
  const [form, setForm] = useState({ amount: "", date: today(), note: "", method: "Cash", receipt: "" });
  const [editing, setEditing] = useState(null); // the entry being edited, null = new entry
  const [error, setError] = useState("");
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
  const selection = useSelection(shown.filter(canDelete).map((e) => e.docId));
  const history = useMemo(
    () => reminders.items.filter((r) => r.customerId === id).sort((a, b) => b.createdAt - a.createdAt),
    [reminders.items, id],
  );

  useShowItem(!customers.loading && !entries.loading && !settings.loading);

  // 👇 The date, Live Khata and link panels open under the tools: bring them up on a phone
  const toolsRef = useRef(null);
  const loading = customers.loading || entries.loading || settings.loading;
  useEffect(() => {
    if (!loading && ["remind", "live", "share", "together"].includes(mode)) toolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    setError("");
    setForm({ amount: "", date: today(), note: "", method: "Cash", receipt: "" });
  }

  function openEdit(row) {
    const entry = row.change ? { ...row, ...row.change } : row; // go on from the version that is waiting
    setMode(entry.type);
    setEditing(entry);
    setError("");
    setForm({
      amount: String(entry.amount),
      date: entry.date,
      note: entry.note || "",
      method: entry.method || "Cash",
      receipt: "",
      attachmentId: entry.attachmentId || "", // photo already saved with this entry
    });
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSave(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError(t("Enter an amount greater than 0"));
    if (!form.date) return setError(t("Please pick a date"));
    if (editing ? editing.shareId : live) {
      const entry = { type: mode, amount, date: form.date, note: form.note.trim(), method: mode === words.methodOn ? form.method : "", attachmentId: form.attachmentId || "" };
      if (editing) together.edit(editing, { ...entry, dueDate: editing.dueDate }, form.receipt);
      else together.add(live, { ...entry, dueDate: mode === "got" && isCustomer && bal > 0 ? customer.dueDate || "" : "" }, form.receipt);
      showDone(t("Sent to {0}. It counts after they accept it.", customer.name));
      navigator.vibrate?.(30);
      return close();
    }
    const data = {
      type: mode,
      amount,
      date: form.date,
      note: form.note.trim(),
      method: mode === words.methodOn ? form.method : "",
      attachmentId: form.receipt ? saveAttachment(uid, form.receipt) : form.attachmentId || "",
    };
    if (editing) {
      updateKhataEntry(uid, editing.docId, { ...data, ...asOwnEntry(editing) });
      // photo was removed or replaced
      if (editing.attachmentId && editing.attachmentId !== data.attachmentId) deleteAttachment(uid, editing.attachmentId);
    } else {
      // the due date is kept with the payment, for the payment record
      const dueDate = mode === "got" && isCustomer && bal > 0 ? customer.dueDate || "" : "";
      addKhataEntry(uid, { ...data, customerId: customer.docId, dueDate });
      if (dueDate && amount >= bal) updateCustomer(uid, customer.docId, { dueDate: "" }); // all paid, so nothing is due
      const actions = messageActions(uid, { phone: customer.phone, text: receiptText(data, bal + (mode === "gave" ? amount : -amount)), name: customer.name, customerId: customer.docId, event: "add", amount });
      showNotice({ tone: "success", text: actions.length ? t("Entry saved. Send receipt:") : t("Entry saved"), seconds: 12, actions });
    }
    navigator.vibrate?.(30);
    if (editing) showDone(t("Changes saved"));
    close();
  }

  // The receipt for this entry, for WhatsApp or SMS
  function receiptText(entry, balance) {
    return receiptMessage({ party: customer, entry, balance, businessName, paymentDetails: settings.paymentDetails, link: tokens[0] && linkUrl(tokens[0]) });
  }

  async function handleDeleteEntry(entry) {
    const question = { text: t("Delete this entry of {0}?", formatMoney(entry.amount)), detail: [customer.name, entry.note, formatDate(entry.date)].filter(Boolean).join(" · ") };
    if (entry.shareId) {
      if (!entry.counted) {
        if (!(await ask(question))) return;
        together.withdraw(entry);
        return showDone(t("Entry deleted"));
      }
      if (!(await ask({ ...question, text: t("Ask {0} to delete this entry of {1}? It stays until they accept.", customer.name, formatMoney(entry.amount)) }))) return;
      if (editing?.docId === entry.docId) close();
      together.remove(entry);
      return showDone(t("Asked {0} to delete the entry", customer.name));
    }
    if (!(await ask(question))) return;
    if (editing?.docId === entry.docId) close();
    deleteKhataEntry(uid, entry.docId);
    if (entry.dueDate && !customer.dueDate) updateCustomer(uid, customer.docId, { dueDate: entry.dueDate }); // due again
    const saved = entries.items.find((e) => e.docId === entry.docId); // without the running balance
    showNotice({
      text: t("Entry deleted"),
      action: { label: t("Undo"), onClick: () => restoreKhataEntry(uid, saved) },
      onExpire: () => entry.attachmentId && deleteAttachment(uid, entry.attachmentId),
    });
  }

  // Own entries go at once (with Undo). In a khata kept together the other person is asked, like for a single entry
  async function handleDeleteMany() {
    const chosen = ledger.filter((e) => selection.picked.includes(e.docId));
    const toAsk = chosen.filter((e) => e.shareId && e.counted);
    const unsent = chosen.filter((e) => e.shareId && !e.counted);
    const ids = chosen.filter((e) => !e.shareId).map((e) => e.docId);
    const own = entries.items.filter((e) => ids.includes(e.docId)); // without the running balance
    const question = {
      text: t("Delete the selected entries ({0})?", chosen.length),
      detail: toAsk.length > 0
        ? t("{0} of them stay until {1} accepts.", toAsk.length, customer.name)
        : listed(chosen.map((e) => [e.note, formatMoney(e.amount)].filter(Boolean).join(" "))),
    };
    if (!(await ask(question))) return;
    if (editing && selection.picked.includes(editing.docId)) close();
    selection.stop();
    toAsk.forEach((e) => together.remove(e));
    unsent.forEach((e) => together.withdraw(e));
    if (own.length === 0) {
      return showNotice({ text: toAsk.length > 0 ? t("Asked {0} to delete {1} entries", customer.name, toAsk.length) : t("Entries deleted ({0})", unsent.length) });
    }
    deleteKhataEntries(uid, own);
    const dueDate = own.map((e) => e.dueDate || "").sort().at(-1);
    if (dueDate && !customer.dueDate) updateCustomer(uid, customer.docId, { dueDate }); // due again
    showNotice({
      text: t("Entries deleted ({0})", own.length + unsent.length),
      action: { label: t("Undo"), onClick: () => restoreKhataEntries(uid, own) },
      onExpire: () => own.forEach((e) => e.attachmentId && deleteAttachment(uid, e.attachmentId)),
    });
  }

  async function handleDelete() {
    if (await ask({ text: t("Delete {0}? This cannot be undone.", customer.name) })) {
      deleteCustomer(uid, customer.docId);
      if (tokens.length) removeLinks(tokens).catch((err) => console.error("Link:", err));
      showDone(t("{0} deleted", customer.name));
      navigate("/khata");
    }
  }


  // Closing the search shows all entries again
  function changeTool(next) {
    if (tool === "search") setSearch("");
    setTool(next);
  }

  async function handlePdf() {
    setExporting(true);
    try {
      const { downloadLedger } = await import("../utils/ledgerPdf");
      downloadLedger({ customer, ledger, businessName, email: user.email, words });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* 👤 Customer + balance */}
      <section>
        <div className="-ms-3 flex items-center gap-1">
          <Link to="/khata" aria-label={t("Back to Khata")} className={iconButton}><Icon name="back" /></Link>
          <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{customer.name}</h2>
          <button onClick={() => (mode === "edit" ? close() : setMode("edit"))} className="min-h-11 rounded-xl px-3 text-[15px] font-semibold text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800">
            {t("Edit")}
          </button>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {[ltr(formatPhone(customer.phone)) || t("No number"), customer.address].filter(Boolean).join(t(", "))}
        </p>
        {customer.notes && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{customer.notes}</p>}

        <p className="mt-5 text-[15px] text-slate-500 dark:text-slate-400">
          {bal > 0 ? t("You will get") : bal < 0 ? t("You will give") : t("All settled")}
        </p>
        <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (bal > 0 ? "text-emerald-600 dark:text-emerald-400" : bal < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
          {formatMoney(Math.abs(bal))}
        </p>
        {due && (
          <p className={"mt-1 text-sm font-semibold " + (due < today() ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
            {due < today() ? t("Overdue since {0}", formatDate(due)) : due === today() ? t("Due today") : t("Due {0}", formatDate(due))}
          </p>
        )}

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button onClick={() => openForm("gave")} className={gaveButton}><EntryLabel icon="up" text={t(words.gave)} /></button>
          <button onClick={() => openForm("got")} className={gotButton}><EntryLabel icon="down" text={t(words.got)} /></button>
        </div>
        {isCustomer && (
          <QuickActions uid={uid} customer={customer} balance={bal} settings={settings} onDate={() => (mode === "remind" ? close() : setMode("remind"))} />
        )}
        {!share && customer.count === 0 && ledger.length === 0 && (
          <button onClick={handleDelete} className="mt-2.5 min-h-11 rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
            <Icon name="trash" /> {t("Delete")}
          </button>
        )}

        <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          {[
            [opening > 0 ? t("Opening (to get)") : opening < 0 ? t("Opening (to give)") : t("Opening"), formatMoney(Math.abs(opening))],
            [t(words.gaveShort), formatMoney(customer.gave)],
            [t(words.gotShort), formatMoney(customer.got)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {record && (record.days !== null || record.withDue > 0) && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {[
              record.days !== null && (record.days < 1 ? t("Usually pays the same day") : record.days === 1 ? t("Usually pays in about 1 day") : t("Usually pays in about {0} days", record.days)),
              record.withDue > 0 && t("Payments on time: {0} of {1}", record.onTime, record.withDue),
            ].filter(Boolean).join(" · ")}
          </p>
        )}
      </section>

      {reply && <LinkReply name={customer.name} reply={reply} balance={bal} />}

      <div ref={toolsRef} className="scroll-mt-4">
      <LedgerTools
        tool={tool}
        setTool={changeTool}
        sorted={sort !== "newest"}
        onPdf={handlePdf}
        exporting={exporting}
        empty={ledger.length === 0}
        liveOpen={["live", "share", "together"].includes(mode)}
        onLive={() => (["live", "share", "together"].includes(mode) ? close() : setMode("live"))}
        status={live ? t("On") : share?.state === "open" ? t("Invited") : ""}
      />
      </div>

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

      {mode === "remind" && (
        <ReminderPanel uid={uid} customer={customer} balance={bal} settings={settings} history={history} onClose={close} />
      )}

      {/* ✏️ Edit customer */}
      {mode === "edit" && (
        <section className={cardClass}>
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

      {/* ➕ New entry / ✏️ edit entry. key: a fresh form each time, so the amount gets focus and scrolls into view */}
      {(mode === "gave" || mode === "got") && (
        <section key={editing?.docId || "new"} className={cardClass}>
          <h3 className="mb-3 text-lg font-bold">
            {editing ? t("Edit entry") : t(mode === "gave" ? words.gave : words.got) + t(", ") + customer.name}
          </h3>
          {editing && (
            <div className="mb-3 flex flex-wrap gap-2">
              {["gave", "got"].map((type) => (
                <button key={type} type="button" aria-pressed={mode === type} onClick={() => setMode(type)} className={pillClass(mode === type)}>
                  {t(words[type])}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>{t("Amount ({0})", currencyMark())}</label>
                <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} autoFocus />
              </div>
              <div>
                <label className={labelClass}>{t("Date")}</label>
                <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
              </div>
            </div>
            {mode === words.methodOn && (
              <div>
                <label className={labelClass}>{t("Payment method")}</label>
                <select name="method" value={form.method} onChange={handleChange} className={inputClass}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={labelClass}>{t("Description (optional)")}</label>
              <input name="note" value={form.note} onChange={handleChange} className={inputClass} placeholder={mode === words.methodOn ? t("e.g. partial payment") : t("e.g. 2 bags of rice")} />
            </div>
            {form.attachmentId ? (
              <div>
                <p className={labelClass}>{t("Receipt photo")}</p>
                <div className="flex items-center gap-2">
                  <AttachmentButton uid={uid} id={form.attachmentId} shareId={editing?.shareId} />
                  <button type="button" onClick={() => setForm({ ...form, attachmentId: "" })} className="py-2 text-sm font-medium text-rose-600 hover:underline dark:text-rose-400">
                    {t("Remove photo")}
                  </button>
                </div>
              </div>
            ) : (
              <AttachmentPicker value={form.receipt} onChange={(receipt) => setForm({ ...form, receipt })} />
            )}
            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{t(error)}</p>}
            <div className="flex gap-2">
              <button type="submit" className={primaryButton + " flex-1"}>
                {editing ? t("Save changes") : t("Save")}
              </button>
              <button type="button" onClick={close} className={secondaryButton}>{t("Cancel")}</button>
            </div>
          </form>
        </section>
      )}

      {/* 📜 Ledger */}
      <section>
        <h3 className={headingClass}>
          {t("History ({0})", shown.length)}
        </h3>
        {ledger.length > 0 && <LedgerFilter tool={tool} search={search} setSearch={setSearch} sort={sort} setSort={setSort} sorts={SORTS} />}
        {ledger.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t("No entries yet.")}</p>
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t("Nothing matches.")}</p>
        ) : (
          <>
          <SelectBar selection={selection} onDelete={handleDeleteMany} />
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {shown.map((e) => (
              <li key={e.docId} id={"item-" + e.docId} className="relative py-3">
               <div className={"flex items-center justify-between gap-3 " + (e.reversed ? "opacity-50" : "")}>
                <SelectBox selection={selection} id={e.docId} label={[e.note, formatMoney(e.amount)].filter(Boolean).join(" ")} />
                <div className="min-w-0 flex-1">
                  <p className={"font-semibold " + (e.reversed ? "line-through" : "")}>
                    {e.note || t(e.type === "gave" ? words.gaveNote : words.gotNote)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[formatDate(e.date), e.method && t(e.method), counts(e) ? t("bal {0}", balanceText(e.running, formatMoney)) : !e.reversed && t("not counted"), e.reversed && t("reversed")].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-2">
                  <span dir="ltr" className={"whitespace-nowrap font-semibold tabular-nums " + (e.type === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                    {e.type === "gave" ? "−" : "+"}{formatMoney(e.amount)}
                  </span>
                  {!selection.on && <div className="-me-2.5 flex items-center">
                    {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} shareId={e.shareId} />}
                    {counts(e) && customer.phone && (
                      <a href={whatsAppLink(customer.phone, receiptText(e, bal))} onClick={() => logNotification(uid, { name: customer.name, customerId: customer.docId, entryId: e.docId, event: "receipt", amount: e.amount, channel: "whatsapp" })} target="_blank" rel="noreferrer" aria-label={t("Send receipt on WhatsApp")} title={t("Send receipt on WhatsApp")} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                        <Icon name="chat" />
                      </a>
                    )}
                    {!e.reversed && (
                      <button onClick={() => openEdit(e)} aria-label={t("Edit entry")} title={t("Edit entry")} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                        <Icon name="edit" />
                      </button>
                    )}
                    {(!e.shareId || e.counted || e.mine) && <button onClick={() => handleDeleteEntry(e)} aria-label={t("Delete entry")} title={t("Delete entry")} className="rounded-xl p-2.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/20">
                      <Icon name="trash" />
                    </button>}
                  </div>}
                </div>
               </div>
               {e.shareId && !selection.on && <EntryApproval entry={e} name={customer.name} words={words} />}
              </li>
            ))}
          </ul>
          </>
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
    </div>
  );
}

// "You Gave (Udhaar)" → big "You Gave" with a small "Udhaar" under it
function EntryLabel({ icon, text }) {
  const [main, extra = ""] = text.split(" (");
  return (
    <>
      <span className="block text-[17px] leading-tight"><Icon name={icon} /> {main}</span>
      <span className="block text-[13px] font-medium ltr:first-letter:uppercase">{extra.replace(")", "")}</span>
    </>
  );
}

export default CustomerPage;
