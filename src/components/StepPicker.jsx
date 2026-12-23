import Icon from "./Icon";
import { iconButton } from "../constants/styles";
import { formatDate, formatMonth, today } from "../utils/helpers";
import { t } from "../i18n";

const two = (n) => String(n).padStart(2, "0");

function moveMonth(month, by) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return d.getFullYear() + "-" + two(d.getMonth() + 1);
}
function moveDay(day, by) {
  const [y, m, n] = day.split("-").map(Number);
  const d = new Date(y, m - 1, n + by);
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
}

// 📅 ‹ December 2026 ›  The arrows go one step, a tap on the name opens the phone's calendar.
//   unit = "month" (value "2026-12") | "day" (value "2026-12-23")
function StepPicker({ unit, value, onChange }) {
  const month = unit === "month";
  const move = month ? moveMonth : moveDay;
  const last = month ? today().slice(0, 7) : today();
  const name = month ? formatMonth(value) : value === today() ? t("Today") : value === moveDay(today(), -1) ? t("Yesterday") : formatDate(value);
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button type="button" onClick={() => onChange(move(value, -1))} aria-label={month ? t("Month before") : t("Day before")} className={iconButton + " text-xl!"}><Icon name="back" /></button>
      <label className="relative flex min-h-11 flex-1 items-center justify-center gap-2 font-semibold focus-within:ring-2 focus-within:ring-indigo-500">
        <Icon name="calendar" className="text-indigo-600 dark:text-indigo-300" /> {name}
        <input type={unit === "month" ? "month" : "date"} value={value} max={last} aria-label={month ? t("Month") : t("Date")} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <button type="button" disabled={value >= last} onClick={() => onChange(move(value, 1))} aria-label={month ? t("Month after") : t("Day after")} className={iconButton + " text-xl! disabled:opacity-30"}><span className="rotate-180"><Icon name="back" /></span></button>
    </div>
  );
}

export default StepPicker;
