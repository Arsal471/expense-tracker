import { currencyMark } from "../utils/currency";
import { daysFromToday, formatDate, today, typedAmount } from "../utils/helpers";
import { pillClass } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

// 🔢 The parts every "how much?" form is made of. They go inside a <BottomSheet>.

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];
export const optionClass = "relative flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold dark:border-slate-700 ";

// The amount after one tap on the number pad
function press(amount, key) {
  if (key === "back") return amount.slice(0, -1);
  if (key === "." && amount.includes(".")) return amount;
  const next = amount === "0" && key !== "." ? key : (amount || (key === "." ? "0" : "")) + key;
  return /^\d{1,10}(\.\d{0,2})?$/.test(next) ? next : amount;
}

// The big amount box. children = a line under it, shown when there is no error
export function AmountField({ inputRef, value, onChange, onFocus, error, children }) {
  return (
    <div>
      <label className="block rounded-2xl border-2 border-indigo-600 px-3.5 py-1.5 dark:border-indigo-400">
        <span className="block text-sm text-slate-500 dark:text-slate-400">{t("How much?")}</span>
        <span dir="ltr" className="flex items-baseline gap-2 text-[28px] font-extrabold tracking-tight">
          {currencyMark()}
          {/* inputMode none: our own number pad is there, so the phone's keyboard stays away */}
          <input ref={inputRef} name="amount" inputMode="none" autoComplete="off" value={value} onChange={(e) => onChange(typedAmount(e.target.value, value))} onFocus={onFocus} placeholder="0" className="w-full min-w-0 bg-transparent outline-none! placeholder:text-slate-400 dark:placeholder:text-slate-500" data-first />
        </span>
      </label>
      <FieldError text={error} />
      {children}
    </div>
  );
}

export function FieldError({ text }) {
  return text ? <p role="alert" className="mt-1 text-sm text-rose-600 dark:text-rose-400">{text}</p> : null;
}

// 📅 Under a date that is still to come: the entry counts at once, so nobody is surprised by the total
export function FutureNote({ date }) {
  return date > today() ? <p role="status" className="mt-1 text-sm text-amber-800 dark:text-amber-300">{t("This date is still to come, but the amount counts from now.")}</p> : null;
}

// The number pad (phones only) with the Save button under it, always in sight: the fields above scroll.
// show = false makes room for the phone's keyboard. fresh = the first number replaces the amount that is there
export function NumberPad({ show, amount, onChange, fresh = false, children }) {
  return (
    <div className="sticky bottom-0 -mx-5 -mb-2 bg-white px-5 pt-1 pb-2 dark:bg-slate-900">
      {show && (
        <div dir="ltr" className="mb-3 grid grid-cols-3 gap-2 sm:hidden">
          {KEYS.map((key) => (
            // preventDefault: the amount keeps the cursor
            <button key={key} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => onChange(press(fresh ? "" : amount, key))} aria-label={key === "back" ? t("Delete the last number") : undefined} className="grid h-11 place-items-center rounded-xl bg-slate-100 text-xl font-bold transition active:bg-indigo-200 dark:bg-slate-800 dark:active:bg-slate-700">
              {key === "back" ? <Icon name="backspace" /> : key}
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

// 📅 A button that says "Today" or the date, and opens the phone's calendar
export function DateButton({ value, onChange, max, label = t("Date"), empty = "" }) {
  return (
    <label className={optionClass + "focus-within:ring-2 focus-within:ring-indigo-500"}>
      <Icon name="calendar" className="text-lg" />
      {!value ? empty : value === today() ? t("Today") : formatDate(value)}
      <input type="date" value={value} max={max} aria-label={label} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </label>
  );
}

// 📅 In 1 week · In 15 days · In 1 month
export function QuickDates({ value, onPick }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[[7, t("In 1 week")], [15, t("In 15 days")], [30, t("In 1 month")]].map(([days, label]) => {
        const date = daysFromToday(days);
        return <button key={days} type="button" aria-pressed={value === date} onClick={() => onPick(date)} className={pillClass(value === date)}>{label}</button>;
      })}
    </div>
  );
}
