// 🎨 Reusable Tailwind class strings
export const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-indigo-900 placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400";

export const labelClass =
  "mb-1 block text-[13px] font-medium text-slate-500 dark:text-slate-400";

export const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900";

export const headingClass = "text-xl font-bold tracking-tight";

export const primaryButton =
  "rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]";

export const secondaryButton =
  "rounded-xl bg-indigo-100 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-200 dark:bg-slate-800 dark:text-indigo-200 dark:hover:bg-slate-700";

// khata: you gave / you got. Cashbook uses gaveButton (firozi) for cash in and outButton (red) for cash out,
// the same colours as its totals.
export const gaveButton =
  "rounded-2xl bg-indigo-600 px-4 py-3 font-bold text-white transition hover:bg-indigo-700 active:scale-[0.98]";

export const gotButton =
  "rounded-2xl bg-amber-400 px-4 py-3 font-bold text-indigo-900 transition hover:bg-amber-500 active:scale-[0.98]";

export const outButton =
  "rounded-2xl bg-rose-600 px-4 py-3 font-bold text-white transition hover:bg-rose-700 active:scale-[0.98]";

// small pill switch (Daily / Weekly / Monthly, Customer / Supplier ...)
export const pillClass = (on) =>
  "rounded-full px-3.5 py-2 text-[13px] font-semibold transition " +
  (on
    ? "bg-indigo-600 text-white"
    : "bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-slate-800 dark:text-indigo-200 dark:hover:bg-slate-700");

export const iconButton =
  "grid h-11 w-11 shrink-0 place-items-center rounded-full text-[22px] transition hover:bg-slate-100 dark:hover:bg-slate-800";
