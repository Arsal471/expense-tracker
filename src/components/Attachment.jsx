import { useState } from "react";
import { compressImage } from "../utils/image";
import { loadAttachment } from "../data/khata";
import { loadSharedPhoto } from "../data/shares";
import { labelClass } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

// 📎 Picker for a receipt photo. value = data URL or "" ; onChange(dataUrl)
export function AttachmentPicker({ value, onChange }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onChange(await compressImage(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className={labelClass}>{t("Receipt photo (optional)")}</label>
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt={t("Receipt")} className="h-14 w-14 rounded-xl border border-slate-200 object-cover dark:border-slate-700" />
          <button type="button" onClick={() => onChange("")} className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline">{t("Remove")}</button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
          {busy ? t("Processing...") : <><Icon name="clip" className="text-base" /> {t("Add photo")}</>}
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(error)}</p>}
    </div>
  );
}

// 📎 Small button that loads and shows a saved receipt. shareId: the entry is in a khata shared with someone
export function AttachmentButton({ uid, id, shareId }) {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(false);

  async function open() {
    setLoading(true);
    try {
      setSrc((shareId && (await loadSharedPhoto(shareId, id))) || (await loadAttachment(uid, id)) || "missing");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button type="button" onClick={open} title={t("View receipt")} className="rounded p-2.5 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
        {loading ? "…" : <Icon name="clip" />}
      </button>
      {src && (
        <div onClick={() => setSrc(null)} className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          {src === "missing" ? (
            <p className="rounded-xl bg-white p-4 text-sm">{t("Receipt not found.")}</p>
          ) : (
            <img src={src} alt={t("Receipt")} className="max-h-full max-w-full rounded-xl" />
          )}
        </div>
      )}
    </>
  );
}
