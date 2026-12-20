import { useState } from "react";
import { inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";

// 👤 Add / edit a customer. initial = existing customer (edit) or undefined (new)
function CustomerForm({ initial, onSubmit, onCancel, submitLabel = "Add Customer" }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    phone: initial?.phone || "",
    address: initial?.address || "",
    notes: initial?.notes || "",
    openingBalance: initial?.openingBalance ? String(initial.openingBalance) : "",
    openingType: initial?.openingType || "receivable",
  });
  const [error, setError] = useState("");

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim().replace(/\s+/g, " ");
    if (!name) return setError("Customer name is required");
    if (name.length > 40) return setError("Name must be 40 characters or less");
    const opening = form.openingBalance === "" ? 0 : Number(form.openingBalance);
    if (isNaN(opening) || opening < 0) return setError("Opening balance must be 0 or more");
    setError("");
    onSubmit({
      name,
      phone: form.phone.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
      openingBalance: opening,
      openingType: form.openingType,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className={labelClass}>Name *</label>
        <input name="name" value={form.name} onChange={handleChange} className={inputClass} placeholder="e.g. Ahmed" autoFocus />
      </div>
      <div>
        <label className={labelClass}>Mobile number</label>
        <input name="phone" type="tel" value={form.phone} onChange={handleChange} className={inputClass} placeholder="03xx-xxxxxxx" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelClass}>Opening balance</label>
          <input name="openingBalance" inputMode="decimal" value={form.openingBalance} onChange={handleChange} className={inputClass} placeholder="0" />
        </div>
        <div>
          <label className={labelClass}>Type</label>
          <select name="openingType" value={form.openingType} onChange={handleChange} className={inputClass}>
            <option value="receivable">They owe me (Lena)</option>
            <option value="payable">I owe them (Dena)</option>
          </select>
        </div>
      </div>
      <div>
        <label className={labelClass}>Address (optional)</label>
        <input name="address" value={form.address} onChange={handleChange} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Notes (optional)</label>
        <input name="notes" value={form.notes} onChange={handleChange} className={inputClass} />
      </div>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton + " flex-1"}>{submitLabel}</button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        )}
      </div>
    </form>
  );
}

export default CustomerForm;
