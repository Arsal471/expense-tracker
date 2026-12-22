import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import ReminderPanel from "../components/ReminderPanel";
import { AttachmentPicker, AttachmentButton } from "../components/Attachment";
import { useSettings } from "../data/settings";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addKhataEntry, updateKhataEntry, deleteKhataEntry, restoreKhataEntry, updateCustomer, deleteCustomer, saveAttachment, deleteAttachment } from "../data/khata";
import { getCustomerBalances, getLedger, openingSigned, PAYMENT_METHODS, PARTY, kindOf, balanceText, receiptMessage, whatsAppLink } from "../utils/khata";
import { formatMoney, formatDate, today } from "../utils/helpers";
import { showNotice } from "../utils/notice";
import { cardClass, gaveButton, gotButton, headingClass, iconButton, inputClass, labelClass, pillClass, secondaryButton } from "../constants/styles";
import Icon from "../components/Icon";

// 📖 One customer's ledger: give udhaar, receive payment, reminders, PDF
function CustomerPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const customers = useUserCollection(uid, "customers");
  const entries = useUserCollection(uid, "khata");
  const reminders = useUserCollection(uid, "reminders");
  const settings = useSettings(user);

  // /khata/<id>?entry=gave (or got / remind) opens that form straight away
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState(() => {
    const entry = params.get("entry");
    return ["gave", "got", "remind"].includes(entry) ? entry : null;
  }); // null | "gave" | "got" | "edit" | "remind"
  const [form, setForm] = useState({ amount: "", date: today(), note: "", method: "Cash", receipt: "" });
  const [editing, setEditing] = useState(null); // the entry being edited, null = new entry
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const customer = useMemo(() => {
    const c = customers.items.find((x) => x.docId === id);
    return c ? getCustomerBalances([c], entries.items)[0] : null;
  }, [customers.items, entries.items, id]);

  const ledger = useMemo(() => (customer ? getLedger(customer, entries.items) : []), [customer, entries.items]);
  const history = useMemo(
    () => reminders.items.filter((r) => r.customerId === id).sort((a, b) => b.createdAt - a.createdAt),
    [reminders.items, id],
  );

  if (customers.loading || entries.loading || settings.loading) {
    return <p className="py-20 text-center text-slate-500 dark:text-slate-400">Loading...</p>;
  }
  if (!customer) {
    return (
      <div className={cardClass + " text-center"}>
        <p className="text-slate-500 dark:text-slate-400">Customer not found.</p>
        <Link to="/khata" className="mt-3 inline-block text-indigo-600 hover:underline">Back to Khata</Link>
      </div>
    );
  }

  const bal = customer.balance;
  const opening = openingSigned(customer);
  const words = PARTY[kindOf(customer)];
  const businessName = settings.businessName;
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

  function openEdit(entry) {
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
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError("Enter an amount greater than 0");
    if (!form.date) return setError("Please pick a date");
    const data = {
      type: mode,
      amount,
      date: form.date,
      note: form.note.trim(),
      method: mode === words.methodOn ? form.method : "",
      attachmentId: form.receipt ? saveAttachment(uid, form.receipt) : form.attachmentId || "",
    };
    if (editing) {
      updateKhataEntry(uid, editing.docId, data);
      // photo was removed or replaced
      if (editing.attachmentId && editing.attachmentId !== data.attachmentId) deleteAttachment(uid, editing.attachmentId);
    } else {
      addKhataEntry(uid, { ...data, customerId: customer.docId });
      const href = receiptLink(data, bal + (mode === "gave" ? amount : -amount));
      showNotice({ text: "Entry saved", seconds: 12, action: href ? { label: "Send receipt", href } : undefined });
    }
    navigator.vibrate?.(30);
    close();
  }

  // WhatsApp link with a receipt for this entry, or "" if there is no number
  function receiptLink(entry, balance) {
    if (!customer.phone) return "";
    return whatsAppLink(customer.phone, receiptMessage({ party: customer, entry, balance, businessName, paymentDetails: settings.paymentDetails }));
  }

  function handleDeleteEntry(entry) {
    if (!confirm(`Delete this entry of ${formatMoney(entry.amount)}?`)) return;
    if (editing?.docId === entry.docId) close();
    deleteKhataEntry(uid, entry.docId);
    const saved = entries.items.find((e) => e.docId === entry.docId); // without the running balance
    showNotice({
      text: "Entry deleted",
      action: { label: "Undo", onClick: () => restoreKhataEntry(uid, saved) },
      onExpire: () => entry.attachmentId && deleteAttachment(uid, entry.attachmentId),
    });
  }

  function handleDelete() {
    if (confirm(`Delete ${customer.name}? This cannot be undone.`)) {
      deleteCustomer(uid, customer.docId);
      navigate("/khata");
    }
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
        <div className="-ml-3 flex items-center gap-1">
          <Link to="/khata" aria-label="Back to Khata" className={iconButton}><Icon name="back" /></Link>
          <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{customer.name}</h2>
          <button onClick={() => (mode === "edit" ? close() : setMode("edit"))} className="min-h-11 rounded-xl px-3 text-[15px] font-semibold text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800">
            Edit
          </button>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {[customer.phone || "No number", customer.address].filter(Boolean).join(", ")}
        </p>
        {customer.notes && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{customer.notes}</p>}

        <p className="mt-5 text-[15px] text-slate-500 dark:text-slate-400">
          {bal > 0 ? "You will get" : bal < 0 ? "You will give" : "All settled"}
        </p>
        <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (bal > 0 ? "text-emerald-600 dark:text-emerald-400" : bal < 0 ? "text-rose-600 dark:text-rose-400" : "")}>
          {formatMoney(Math.abs(bal))}
        </p>
        {due && (
          <p className={"mt-1 text-sm font-semibold " + (due < today() ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
            {due < today() ? `Overdue since ${formatDate(due)}` : due === today() ? "Due today" : `Due ${formatDate(due)}`}
          </p>
        )}

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button onClick={() => openForm("gave")} className={gaveButton}><EntryLabel icon="up" text={words.gave} /></button>
          <button onClick={() => openForm("got")} className={gotButton}><EntryLabel icon="down" text={words.got} /></button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          {kindOf(customer) === "customer" && (
            <button onClick={() => (mode === "remind" ? close() : setMode("remind"))} className={secondaryButton + " flex-1"}>
              <Icon name="send" /> Reminder
            </button>
          )}
          <button onClick={handlePdf} disabled={exporting} className={secondaryButton + " flex-1 disabled:opacity-50"}>
            {exporting ? "Preparing..." : <><Icon name="download" /> Ledger PDF</>}
          </button>
          {customer.count === 0 && ledger.length === 0 && (
            <button onClick={handleDelete} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
              <Icon name="trash" /> Delete
            </button>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          {[
            ["Opening" + (opening > 0 ? " (to get)" : opening < 0 ? " (to give)" : ""), formatMoney(Math.abs(opening))],
            [words.gaveShort, formatMoney(customer.gave)],
            [words.gotShort, formatMoney(customer.got)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {mode === "remind" && (
        <ReminderPanel uid={uid} customer={customer} balance={bal} settings={settings} history={history} onClose={close} />
      )}

      {/* ✏️ Edit customer */}
      {mode === "edit" && (
        <section className={cardClass}>
          <CustomerForm
            initial={customer}
            parties={customers.items}
            submitLabel="Save changes"
            onCancel={close}
            onSubmit={(data) => {
              updateCustomer(uid, customer.docId, data);
              close();
            }}
          />
        </section>
      )}

      {/* ➕ New entry / ✏️ edit entry. key: a fresh form each time, so the amount gets focus and scrolls into view */}
      {(mode === "gave" || mode === "got") && (
        <section key={editing?.docId || "new"} className={cardClass}>
          <h3 className="mb-3 text-lg font-bold">
            {editing ? "Edit entry" : (mode === "gave" ? words.gave : words.got) + ", " + customer.name}
          </h3>
          {editing && (
            <div className="mb-3 flex flex-wrap gap-2">
              {["gave", "got"].map((type) => (
                <button key={type} type="button" aria-pressed={mode === type} onClick={() => setMode(type)} className={pillClass(mode === type)}>
                  {words[type]}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Amount (Rs)</label>
                <input name="amount" inputMode="decimal" value={form.amount} onChange={handleChange} className={inputClass} autoFocus />
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input name="date" type="date" value={form.date} max={today()} onChange={handleChange} className={inputClass} />
              </div>
            </div>
            {mode === words.methodOn && (
              <div>
                <label className={labelClass}>Payment method</label>
                <select name="method" value={form.method} onChange={handleChange} className={inputClass}>
                  {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={labelClass}>Description (optional)</label>
              <input name="note" value={form.note} onChange={handleChange} className={inputClass} placeholder={mode === words.methodOn ? "e.g. partial payment" : "e.g. 2 bags of rice"} />
            </div>
            {form.attachmentId ? (
              <div>
                <p className={labelClass}>Receipt photo</p>
                <div className="flex items-center gap-2">
                  <AttachmentButton uid={uid} id={form.attachmentId} />
                  <button type="button" onClick={() => setForm({ ...form, attachmentId: "" })} className="py-2 text-sm font-medium text-rose-600 hover:underline dark:text-rose-400">
                    Remove photo
                  </button>
                </div>
              </div>
            ) : (
              <AttachmentPicker value={form.receipt} onChange={(receipt) => setForm({ ...form, receipt })} />
            )}
            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className={"flex-1 " + (mode === "gave" ? gaveButton : gotButton)}>
                {editing ? "Save changes" : "Save"}
              </button>
              <button type="button" onClick={close} className={secondaryButton}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {/* 📜 Ledger */}
      <section>
        <h3 className={headingClass}>
          History ({ledger.length})
        </h3>
        {ledger.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No entries yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {[...ledger].reverse().map((e) => (
              <li key={e.docId} className={"flex items-center justify-between gap-3 py-3 " + (e.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"font-semibold " + (e.reversed ? "line-through" : "")}>
                    {e.note || (e.type === "gave" ? words.gaveNote : words.gotNote)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(e.date)}{e.method ? ` · ${e.method}` : ""} · bal {balanceText(e.running, formatMoney)}
                    {e.reversed && " · reversed"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-2">
                  <span className={"whitespace-nowrap font-semibold tabular-nums " + (e.type === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                    {e.type === "gave" ? "−" : "+"}{formatMoney(e.amount)}
                  </span>
                  <div className="-mr-2.5 flex items-center">
                    {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} />}
                    {!e.reversed && customer.phone && (
                      <a href={receiptLink(e, bal)} target="_blank" rel="noreferrer" aria-label="Send receipt on WhatsApp" title="Send receipt on WhatsApp" className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                        <Icon name="chat" />
                      </a>
                    )}
                    {!e.reversed && (
                      <button onClick={() => openEdit(e)} aria-label="Edit entry" title="Edit entry" className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                        <Icon name="edit" />
                      </button>
                    )}
                    <button onClick={() => handleDeleteEntry(e)} aria-label="Delete entry" title="Delete entry" className="rounded-xl p-2.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/20">
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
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
      <span className="block text-[13px] font-medium first-letter:uppercase">{extra.replace(")", "")}</span>
    </>
  );
}

export default CustomerPage;
