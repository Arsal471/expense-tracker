import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ContactPicker from "./ContactPicker";
import Icon from "./Icon";
import { typedAmount } from "../utils/helpers";
import { findDuplicate, formatPhone, isPhone } from "../utils/khata";
import { getTint, inputClass, labelClass, oweTint, primaryButton, secondaryButton } from "../constants/styles";
import { t, ltr } from "../i18n";

const fieldClass = inputClass + " mt-1 min-h-11";

// 👤 Add / edit a customer. initial = existing customer (edit) or undefined (new)
// lockOpening: the khata is shared, so the opening balance both agreed on cannot be changed by one of them
// parties = everyone already in the khata, to warn about adding the same person twice
function CustomerForm({ initial, lockOpening = false, parties = [], onSubmit, onCancel, submitLabel, defaultKind = "customer" }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    phone: initial?.phone || "",
    address: initial?.address || "",
    notes: initial?.notes || "",
    openingBalance: initial?.openingBalance ? String(initial.openingBalance) : "",
    openingType: initial?.openingType || (defaultKind === "supplier" ? "payable" : "receivable"),
    kind: initial?.kind || defaultKind,
  });
  const { user } = useAuth();
  const formRef = useRef(null);
  const [picking, setPicking] = useState(false); // contact list open?
  const [error, setError] = useState(null); // { field, text }: shown under that field
  const [detailsOpen] = useState(form.kind === "supplier" || Boolean(form.openingBalance || form.address || form.notes)); // filled in before: show it
  const [duplicate, setDuplicate] = useState(null); // same person already saved? the second tap on save goes ahead

  function fail(field, text) {
    setError({ field, text });
    const input = formRef.current.elements[field];
    input.closest("details")?.setAttribute("open", "");
    input.focus();
  }

  function handleChange(e) {
    if (error?.field === e.target.name) setError(null);
    setDuplicate(null);
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!name) return fail("name", t("Write the name first"));
    if (name.length > 40) return fail("name", t("Name must be 40 characters or less"));
    const opening = form.openingBalance === "" ? 0 : Number(form.openingBalance);
    if (isNaN(opening) || opening < 0) return fail("openingBalance", t("Write only a number, e.g. 500"));
    if (form.phone.trim() && !isPhone(form.phone) && form.phone.trim() !== initial?.phone) return fail("phone", t("Check the mobile number, e.g. 0300-1234567 or +92 300 1234567"));
    setError(null);
    const phone = formatPhone(form.phone);
    const changed = !initial || initial.name !== name || formatPhone(initial.phone) !== phone || initial.kind !== form.kind;
    const match = changed && !duplicate && findDuplicate(parties, { name, phone, kind: form.kind }, initial?.docId);
    if (match) return setDuplicate(match);
    onSubmit({
      name,
      phone,
      address: form.address.trim(),
      notes: form.notes.trim(),
      openingBalance: opening,
      openingType: form.openingType,
      kind: form.kind,
    });
  }

  const errorOf = (field) => error?.field === field && <span role="alert" className="mt-1 block text-sm text-rose-600 dark:text-rose-400">{error.text}</span>;

  return (
    <form onSubmit={handleSubmit} ref={formRef} noValidate className="flex flex-col gap-3">
      <button type="button" onClick={() => setPicking(true)} className={secondaryButton + " min-h-11 w-full"}>
        <Icon name="user" /> {t("Choose from contacts")}
      </button>
      {picking && (
        <ContactPicker
          uid={user.uid}
          onClose={() => setPicking(false)}
          onSelect={(contact) => {
            setDuplicate(null);
            setError(null);
            setForm((f) => ({ ...f, ...contact }));
            setPicking(false);
          }}
        />
      )}
      <label className={labelClass}>
        {t("Name")}
        <input name="name" value={form.name} onChange={handleChange} aria-invalid={error?.field === "name"} className={fieldClass} placeholder={t("e.g. Ahmed")} autoFocus />
        {errorOf("name")}
      </label>
      <label className={labelClass}>
        {t("Mobile number (optional)")}
        <input name="phone" type="tel" value={form.phone} onChange={handleChange} aria-invalid={error?.field === "phone"} className={fieldClass} placeholder="03xx-xxxxxxx" />
        {errorOf("phone")}
      </label>

      <details open={detailsOpen} className="border-t border-slate-200 pt-1 dark:border-slate-800">
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-indigo-600 dark:text-indigo-300">
          {t("More details")}
          <span className="block text-[13px] font-normal text-slate-500 dark:text-slate-400">{lockOpening ? t("Address, notes") : t("Old balance, supplier, address, notes")}</span>
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {!lockOpening && (
            <>
              <div role="group" aria-label={t("Who are they?")}>
                <p className={labelClass}>{t("Who are they?")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {[["customer", t("Customer"), t("I sell to them")], ["supplier", t("Supplier"), t("I buy from them")]].map(([k, label, hint]) => (
                    <Choice key={k} on={form.kind === k} onClick={() => { setDuplicate(null); setForm({ ...form, kind: k, openingType: k === "supplier" ? "payable" : "receivable" }); }}>
                      {label}
                      <span className="block text-[13px] font-normal">{hint}</span>
                    </Choice>
                  ))}
                </div>
              </div>
              <label className={labelClass}>
                {t("Old balance, from before this app")}
                <input name="openingBalance" inputMode="decimal" value={form.openingBalance} onChange={(e) => { setError(null); setForm({ ...form, openingBalance: typedAmount(e.target.value, form.openingBalance) }); }} aria-invalid={error?.field === "openingBalance"} className={fieldClass} placeholder="0" />
                {errorOf("openingBalance")}
              </label>
              {Number(form.openingBalance) > 0 && (
                <div role="group" aria-label={t("Who owes this?")} className="grid grid-cols-2 gap-2">
                  <Choice on={form.openingType === "receivable"} color={getTint} onClick={() => setForm({ ...form, openingType: "receivable" })}>{t("They owe me")}</Choice>
                  <Choice on={form.openingType === "payable"} color={oweTint} onClick={() => setForm({ ...form, openingType: "payable" })}>{t("I owe them")}</Choice>
                </div>
              )}
            </>
          )}
          <label className={labelClass}>
            {t("Address (optional)")}
            <input name="address" value={form.address} onChange={handleChange} className={fieldClass} />
          </label>
          <label className={labelClass}>
            {t("Notes (optional)")}
            <input name="notes" value={form.notes} onChange={handleChange} className={fieldClass} />
          </label>
        </div>
      </details>

      {duplicate && (
        <p role="alert" className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
          {t("{0} is already in your khata.", duplicate.name + (duplicate.phone && ` (${ltr(duplicate.phone)})`))}{" "}
          <Link to={"/khata/" + duplicate.docId} className="font-bold underline">{t("Open")}</Link>
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton + " min-h-11 flex-1"}>
          {duplicate ? t("Save anyway") : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>{t("Cancel")}</button>
        )}
      </div>
    </form>
  );
}

// One of two answers, as a big button
function Choice({ on, color = "bg-indigo-100 text-indigo-700 dark:bg-slate-800 dark:text-indigo-200", onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={"min-h-11 rounded-xl px-3 py-2 text-sm font-semibold transition " + (on ? color + " ring-2 ring-current" : "border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300")}>
      {children}
    </button>
  );
}

export default CustomerForm;
