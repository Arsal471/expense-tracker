import { useState } from "react";
import { compressImage } from "../utils/image";
import { loadAttachment } from "../data/khata";
import { loadSharedPhoto } from "../data/shares";
import { labelClass } from "../constants/styles";
import BottomSheet from "./BottomSheet";
import Icon from "./Icon";
import { t } from "../i18n";

// 📎 Picker for a receipt photo. value = data URL or "" ; onChange(dataUrl). compact = one button, no label above
export function AttachmentPicker({ value, onChange, compact }) {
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
      {!compact && <p className={labelClass}>{t("Receipt photo (optional)")}</p>}
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt={t("Receipt")} className="h-14 w-14 rounded-xl border border-slate-200 object-cover dark:border-slate-700" />
          <button type="button" onClick={() => onChange("")} className="min-h-11 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:underline">{t("Remove")}</button>
        </div>
      ) : (
        <label className={"flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 " + (compact ? "" : "border-dashed")}>
          {busy ? t("Processing...") : <><Icon name="clip" className="text-base" /> {t("Add photo")}</>}
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(error)}</p>}
    </div>
  );
}

// 📎 Button that loads and shows a saved receipt, only an icon without a label. shareId: the entry is in a khata shared with someone
export function AttachmentButton({ uid, id, shareId, label }) {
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
      <button type="button" onClick={open} title={t("View receipt")} aria-label={label ? undefined : t("View receipt")} className={label ? "flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-semibold dark:bg-slate-800" : "grid h-11 w-11 place-items-center rounded-full text-base text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"}>
        {loading ? "…" : <><Icon name="clip" /> {label}</>}
      </button>
      {src && (
        <BottomSheet title={t("Receipt")} onClose={() => setSrc(null)}>
          {src === "missing" ? <p>{t("Receipt not found.")}</p> : <img src={src} alt={t("Receipt")} className="mx-auto max-h-[75dvh] max-w-full rounded-xl" />}
        </BottomSheet>
      )}
    </>
  );
}
