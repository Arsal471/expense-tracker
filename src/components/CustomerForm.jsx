import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ContactPicker from "./ContactPicker";
import Icon from "./Icon";
import { findDuplicate, formatPhone, isPhone } from "../utils/khata";
import { inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import { t, ltr } from "../i18n";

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
  const [picking, setPicking] = useState(false); // contact list open?
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(null); // same person already saved? the second tap on save goes ahead

  function handleChange(e) {
    setDuplicate(null);
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!name) return setError(t("Name is required"));
    if (name.length > 40) return setError(t("Name must be 40 characters or less"));
    const opening = form.openingBalance === "" ? 0 : Number(form.openingBalance);
    if (isNaN(opening) || opening < 0) return setError(t("Opening balance must be 0 or more"));
    setError("");
    if (form.phone.trim() && !isPhone(form.phone) && form.phone.trim() !== initial?.phone) return setError(t("Check the mobile number, e.g. 0300-1234567 or +92 300 1234567"));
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

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {!lockOpening && <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {["customer", "supplier"].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => { setDuplicate(null); setForm({ ...form, kind: k, openingType: k === "supplier" ? "payable" : "receivable" }); }}
            className={"rounded-lg py-1.5 text-xs font-semibold capitalize " + (form.kind === k ? "bg-white text-indigo-700  dark:bg-slate-900 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400")}
          >
            {k === "customer" ? t("Customer") : t("Supplier")}
          </button>
        ))}
      </div>}
      <button type="button" onClick={() => setPicking(true)} className={secondaryButton + " min-h-11 w-full"}>
        <Icon name="user" /> {t("Choose from contacts")}
      </button>
      {picking && (
        <ContactPicker
          uid={user.uid}
          onClose={() => setPicking(false)}
          onSelect={(contact) => {
            setDuplicate(null);
            setForm((f) => ({ ...f, ...contact }));
            setPicking(false);
          }}
        />
      )}
      <div>
        <label className={labelClass}>{t("Name *")}</label>
        <input name="name" value={form.name} onChange={handleChange} className={inputClass} placeholder={t("e.g. Ahmed")} autoFocus />
      </div>
      <div>
        <label className={labelClass}>{t("Mobile number")}</label>
        <input name="phone" type="tel" value={form.phone} onChange={handleChange} className={inputClass} placeholder="03xx-xxxxxxx" />
      </div>
      {!lockOpening && <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelClass}>{t("Opening balance")}</label>
          <input name="openingBalance" inputMode="decimal" value={form.openingBalance} onChange={handleChange} className={inputClass} placeholder="0" />
        </div>
        <div>
          <label className={labelClass}>{t("Type")}</label>
          <select name="openingType" value={form.openingType} onChange={handleChange} className={inputClass}>
            <option value="receivable">{t("They owe me (Lena)")}</option>
            <option value="payable">{t("I owe them (Dena)")}</option>
          </select>
        </div>
      </div>}
      <div>
        <label className={labelClass}>{t("Address (optional)")}</label>
        <input name="address" value={form.address} onChange={handleChange} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>{t("Notes (optional)")}</label>
        <input name="notes" value={form.notes} onChange={handleChange} className={inputClass} />
      </div>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{t(error)}</p>}
      {duplicate && (
        <p role="alert" className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
          {t("{0} is already in your khata.", duplicate.name + (duplicate.phone && ` (${ltr(duplicate.phone)})`))}{" "}
          <Link to={"/khata/" + duplicate.docId} className="font-bold underline">{t("Open")}</Link>
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton + " flex-1"}>
          {duplicate ? t("Save anyway") : submitLabel || (form.kind === "supplier" ? t("Add Supplier") : t("Add Customer"))}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>{t("Cancel")}</button>
        )}
      </div>
    </form>
  );
}

export default CustomerForm;
