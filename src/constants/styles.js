// 🎨 Reusable Tailwind class strings
export const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-indigo-900 placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400";

export const labelClass =
  "mb-1 block text-[13px] font-medium text-slate-500 dark:text-slate-400";

export const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900";

export const headingClass = "text-xl font-bold tracking-tight";

export const primaryButton =
  "min-h-11 content-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]";

export const secondaryButton =
  "min-h-11 content-center rounded-xl bg-indigo-100 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-200 dark:bg-slate-800 dark:text-indigo-200 dark:hover:bg-slate-700";

// Soft colours with a meaning: green = money to get, red = money to give
export const getTint = "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
export const oweTint = "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300";

// khata: you gave (firozi) / you got (mango)
export const gaveTint = "bg-indigo-200/80 text-indigo-700 dark:bg-slate-800 dark:text-indigo-200";
export const gotTint = "bg-amber-200 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";

const bigButton = "min-h-12 rounded-2xl px-4 py-3 font-bold transition hover:brightness-95 active:scale-[0.98] ";
export const gaveButton = bigButton + gaveTint;
export const gotButton = bigButton + gotTint;
// cashbook: cash in / cash out
export const inButton = bigButton + "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
export const outButton = bigButton + "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300";

// small pill switch (Daily / Weekly / Monthly, Customer / Supplier ...)
export const pillClass = (on) =>
  "min-h-11 rounded-full px-4 py-2 text-[13px] font-semibold transition " +
  (on
    ? "bg-indigo-600 text-white"
    : "bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-slate-800 dark:text-indigo-200 dark:hover:bg-slate-700");

export const iconButton =
  "grid h-11 w-11 shrink-0 place-items-center rounded-full text-[22px] transition hover:bg-slate-100 dark:hover:bg-slate-800";

// 💰 The main amount at the top of a page: medium, the same size on every page
export const amountClass = "text-[28px] leading-tight font-extrabold tracking-tight break-words tabular-nums ";
