import Icon from "./Icon";
import { t } from "../i18n";

const linkClass = "min-h-11 rounded-xl px-2 text-sm font-semibold text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800";

// ☑️ Above a list: a "Select" button, and while choosing: how many, Select all, Delete, Cancel.
// selection = useSelection(ids). onDelete = asks and deletes the chosen rows
export function SelectBar({ selection, onDelete }) {
  const { ids, on, picked, start, stop, toggleAll } = selection;
  if (!on) {
    if (ids.length < 2) return null;
    return (
      <div className="flex justify-end">
        <button onClick={start} className={linkClass}>{t("Select")}</button>
      </div>
    );
  }
  return (
    <div className="sticky top-2 z-20 my-2 flex flex-wrap items-center rounded-2xl border border-slate-200 bg-white p-1.5 ps-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p role="status" className="me-auto text-sm font-semibold">{t("{0} selected", picked.length)}</p>
      <button onClick={toggleAll} className={linkClass}>{picked.length === ids.length ? t("Select none") : t("Select all")}</button>
      <button onClick={stop} className={linkClass}>{t("Cancel")}</button>
      <button onClick={onDelete} disabled={picked.length === 0} className="min-h-11 rounded-xl bg-rose-600 px-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-40">
        <Icon name="trash" /> {t("Delete")}
      </button>
    </div>
  );
}

// The box of one row. The row must be "relative": a tap anywhere on it counts
export function SelectBox({ selection, id, label }) {
  if (!selection.on) return null;
  if (!selection.can(id)) return <span className="w-5 shrink-0" />;
  return (
    <label className="grid shrink-0 cursor-pointer place-items-center after:absolute after:inset-0">
      <input type="checkbox" checked={selection.has(id)} onChange={() => selection.toggle(id)} aria-label={label} className="h-5 w-5 accent-indigo-600" />
    </label>
  );
}
