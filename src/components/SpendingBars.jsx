import { useState } from "react";
import { formatDate, formatDayMonth, formatMoney, formatMonth } from "../utils/helpers";
import { niceMax } from "../utils/dashboard";
import { ltr, t } from "../i18n";

const short = (n) => ltr(n >= 10000 ? (n / 1000).toLocaleString("en-PK") + "K" : n.toLocaleString("en-PK"));

// 📊 Spending over time. unit = "day" | "week" | "month", bars = [{ from, to, amount }] from spendingBars()
function SpendingBars({ unit, bars }) {
  const [active, setActive] = useState(null); // index of the bar being pointed at
  const biggest = bars.reduce((best, b, i) => (b.amount > bars[best].amount ? i : best), 0);
  const top = niceMax(bars[biggest].amount);

  const name = (b) =>
    unit === "month" ? formatMonth(b.from.slice(0, 7)) : unit === "week" && b.from !== b.to ? `${formatDayMonth(b.from)} – ${formatDayMonth(b.to)}` : formatDate(b.from);
  const picked = bars[active] || bars[biggest];

  // about 4 dates under the chart, never all of them. The last one is left out when it has no room.
  const every = Math.ceil(bars.length / 4);
  const labels = bars.filter((_, i) => i % every === 0 && (i === 0 || bars.length - i >= every * 0.7));

  return (
    <div>
      {/* what the bar under the finger / mouse says; the highest bar when nothing is pointed at */}
      <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
        {bars[active] ? name(picked) : t("Highest: {0}", name(picked))}{" "}
        <span className="font-bold text-indigo-900 dark:text-slate-100">{formatMoney(picked.amount)}</span>
      </p>

      <div className="flex gap-2" aria-hidden="true">
        <div className="flex h-40 w-9 shrink-0 flex-col justify-between text-end text-[11px] leading-none text-slate-500 tabular-nums dark:text-slate-400">
          <span>{short(top)}</span>
          <span>{short(top / 2)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            {[0, 50, 100].map((y) => (
              <span key={y} className="absolute inset-x-0 border-t border-slate-200 dark:border-slate-800" style={{ top: y + "%" }} />
            ))}
            <div className="absolute inset-0 flex" onPointerLeave={() => setActive(null)}>
              {bars.map((b, i) => (
                <div key={b.from} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                  <div
                    className={"w-full max-w-6 rounded-t bg-indigo-600 transition-opacity dark:bg-indigo-400 " + (active !== null && active !== i ? "opacity-40" : "")}
                    style={{ height: (b.amount / top) * 100 + "%", minHeight: b.amount > 0 ? 2 : 0 }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex text-[11px] text-slate-500 dark:text-slate-400">
            {labels.map((b, i) => (
              <span key={b.from} className="min-w-0 whitespace-nowrap" style={{ flex: i === labels.length - 1 ? bars.length - i * every : every }}>
                {unit === "month" ? formatMonth(b.from.slice(0, 7)).split(" ")[0].slice(0, 3) + " " + b.from.slice(2, 4) : formatDayMonth(b.from)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="min-h-11 cursor-pointer content-center text-[13px] font-medium text-slate-500 dark:text-slate-400">{t("Show as a list")}</summary>
        <table className="mt-2 w-full">
          <tbody>
            {bars.filter((b) => b.amount > 0).map((b) => (
              <tr key={b.from} className="border-t border-slate-200 dark:border-slate-800">
                <td className="py-1.5">{name(b)}</td>
                <td className="py-1.5 text-end font-semibold tabular-nums">{formatMoney(b.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export default SpendingBars;
