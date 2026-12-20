import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CustomerForm from "../components/CustomerForm";
import ReminderPanel from "../components/ReminderPanel";
import { AttachmentPicker, AttachmentButton } from "../components/Attachment";
import { useSettings } from "../data/settings";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { addKhataEntry, reverseKhataEntry, updateCustomer, deleteCustomer, saveAttachment } from "../data/khata";
import { getCustomerBalances, getLedger, openingSigned, PAYMENT_METHODS, PARTY, kindOf, balanceText } from "../utils/khata";
import { formatMoney, formatDate, today } from "../utils/helpers";
import { cardClass, inputClass, labelClass, secondaryButton } from "../constants/styles";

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

  const [mode, setMode] = useState(null); // null | "gave" | "got" | "edit" | "remind"
  const [form, setForm] = useState({ amount: "", date: today(), note: "", method: "Cash", receipt: "" });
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
    return <p className="py-20 text-center text-slate-500">⏳ Loading...</p>;
  }
  if (!customer) {
    return (
      <div className={cardClass + " text-center"}>
        <p className="text-slate-500">Customer not found.</p>
        <Link to="/khata" className="mt-3 inline-block text-indigo-600 hover:underline">← Back to Khata</Link>
      </div>
    );
  }

  const bal = customer.balance;
  const words = PARTY[kindOf(customer)];
  const businessName = settings.businessName;
  const due = customer.dueDate && bal > 0 ? customer.dueDate : "";

  function openForm(type) {
    setMode(type);
    setError("");
    setForm({ amount: "", date: today(), note: "", method: "Cash", receipt: "" });
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSave(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (form.amount === "" || isNaN(amount) || amount <= 0) return setError("Enter an amount greater than 0");
    if (!form.date) return setError("Please pick a date");
    addKhataEntry(uid, {
      customerId: customer.docId,
      type: mode,
      amount,
      date: form.date,
      note: form.note.trim(),
      method: mode === words.methodOn ? form.method : "",
      attachmentId: form.receipt ? saveAttachment(uid, form.receipt) : "",
    });
    navigator.vibrate?.(30);
    setMode(null);
  }

  function handleReverse(entry) {
    if (confirm(`Reverse this entry of ${formatMoney(entry.amount)}? It stays in history but no longer counts.`)) {
      reverseKhataEntry(uid, entry.docId);
    }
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
    <div className="space-y-6">
      <Link to="/khata" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">← All {words.plural.toLowerCase()}</Link>

      {/* 👤 Customer + balance */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">{customer.name}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {customer.phone || "No number"}{customer.address ? ` · ${customer.address}` : ""}
            </p>
            {customer.notes && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">📝 {customer.notes}</p>}
            {due && (
              <p className={"mt-1 text-sm font-medium " + (due < today() ? "text-rose-600" : due === today() ? "text-amber-600" : "text-slate-500 dark:text-slate-400")}>
                🔔 Due {formatDate(due)}{due < today() ? " (overdue)" : due === today() ? " (today)" : ""}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className={"text-2xl font-bold tabular-nums " + (bal > 0 ? "text-emerald-600 dark:text-emerald-400" : bal < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400")}>
              {formatMoney(Math.abs(bal))}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {bal > 0 ? "You will get" : bal < 0 ? "You will give" : "All settled ✅"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
            <p className="text-slate-500 dark:text-slate-400">Opening</p>
            <p className="font-semibold tabular-nums">{balanceText(openingSigned(customer), formatMoney)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
            <p className="text-slate-500 dark:text-slate-400">{words.gaveShort}</p>
            <p className="font-semibold tabular-nums">{formatMoney(customer.gave)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
            <p className="text-slate-500 dark:text-slate-400">{words.gotShort}</p>
            <p className="font-semibold tabular-nums">{formatMoney(customer.got)}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={() => openForm("gave")} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">
            ⬆️ {words.gave}
          </button>
          <button onClick={() => openForm("got")} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            ⬇️ {words.got}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {kindOf(customer) === "customer" && (
            <button onClick={() => setMode(mode === "remind" ? null : "remind")} className={secondaryButton + " text-xs"}>🔔 Reminder</button>
          )}
          <button onClick={handlePdf} disabled={exporting} className={secondaryButton + " text-xs disabled:opacity-50"}>
            {exporting ? "Preparing..." : "⬇️ Ledger PDF"}
          </button>
          <button onClick={() => setMode(mode === "edit" ? null : "edit")} className={secondaryButton + " text-xs"}>✏️ Edit</button>
          {customer.count === 0 && ledger.length === 0 && (
            <button onClick={handleDelete} className="rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
              🗑️ Delete
            </button>
          )}
        </div>
      </section>

      {mode === "remind" && (
        <ReminderPanel uid={uid} customer={customer} balance={bal} settings={settings} history={history} onClose={() => setMode(null)} />
      )}

      {/* ✏️ Edit customer */}
      {mode === "edit" && (
        <section className={cardClass}>
          <CustomerForm
            initial={customer}
            submitLabel="Save changes"
            onCancel={() => setMode(null)}
            onSubmit={(data) => {
              updateCustomer(uid, customer.docId, data);
              setMode(null);
            }}
          />
        </section>
      )}

      {/* ➕ New entry */}
      {(mode === "gave" || mode === "got") && (
        <section className={cardClass}>
          <h3 className={"mb-3 font-semibold " + (mode === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
            {(mode === "gave" ? words.gave : words.got) + " · " + customer.name}
          </h3>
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
            <AttachmentPicker value={form.receipt} onChange={(receipt) => setForm({ ...form, receipt })} />
            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className={"flex-1 rounded-lg px-4 py-2 text-sm font-semibold text-white " + (mode === "gave" ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700")}>
                Save
              </button>
              <button type="button" onClick={() => setMode(null)} className={secondaryButton}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {/* 📜 Ledger */}
      <section className={cardClass}>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          📜 History ({ledger.length})
        </h3>
        {ledger.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No entries yet.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {[...ledger].reverse().map((e) => (
              <li key={e.docId} className={"flex items-center justify-between gap-3 py-3 " + (e.reversed ? "opacity-50" : "")}>
                <div className="min-w-0">
                  <p className={"text-sm font-medium " + (e.reversed ? "line-through" : "")}>
                    {e.note || (e.type === "gave" ? words.gaveNote : words.gotNote)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(e.date)}{e.method ? ` · ${e.method}` : ""} · bal {balanceText(e.running, formatMoney)}
                    {e.reversed && " · reversed"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={"whitespace-nowrap font-semibold tabular-nums " + (e.type === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                    {e.type === "gave" ? "−" : "+"}{formatMoney(e.amount)}
                  </span>
                  {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} />}
                  {!e.reversed && (
                    <button onClick={() => handleReverse(e)} title="Reverse (undo) this entry" className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800">
                      ↩️
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default CustomerPage;
