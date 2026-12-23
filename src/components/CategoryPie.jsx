import { useState } from "react";
import Icon from "./Icon";
import { formatMoney } from "../utils/helpers";
import { t } from "../i18n";

const SIZE = 180;
const MIDDLE = SIZE / 2;
const OUTER = 88;
const INNER = 56;
const rowClass = "flex w-full items-center gap-2 px-2 py-1.5 text-start";

const point = (r, angle) => `${MIDDLE + r * Math.sin(angle)} ${MIDDLE - r * Math.cos(angle)}`;

// Path of one slice, angles in radians starting at 12 o'clock
function slicePath(start, end) {
  const large = end - start > Math.PI ? 1 : 0;
  return `M${point(OUTER, start)} A${OUTER} ${OUTER} 0 ${large} 1 ${point(OUTER, end)} L${point(INNER, end)} A${INNER} ${INNER} 0 ${large} 0 ${point(INNER, start)}Z`;
}

// 🥧 Spending by category. slices = [{ name, amount, color }] from categorySlices()
// onPick(name) = makes the list tappable, except "Other": that can be several small categories together.
// The list next to it has every name, amount and share, so nothing depends on colour alone.
function CategoryPie({ slices, onPick }) {
  const [active, setActive] = useState(null); // name of the slice being pointed at
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  const shown = slices.find((s) => s.name === active);

  const angles = slices.map((s, i) => {
    const before = slices.slice(0, i).reduce((sum, x) => sum + x.amount, 0);
    return [(before / total) * 2 * Math.PI, ((before + s.amount) / total) * 2 * Math.PI];
  });
  const share = (amount) => {
    const percent = (amount / total) * 100;
    return percent < 1 ? "<1%" : Math.round(percent) + "%";
  };

  const row = (s) => (
    <>
      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: `var(--chart-${s.color})` }} />
      <span className="min-w-0 flex-1 truncate">{t(s.name)}</span>
      <span className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(s.amount)}</span>
      <span dir="ltr" className="w-9 text-end text-xs text-slate-500 tabular-nums dark:text-slate-400">{share(s.amount)}</span>
    </>
  );

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative shrink-0" onPointerLeave={() => setActive(null)}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t("Spending by category")}>
          {slices.map((s, i) => {
            const common = {
              style: { fill: `var(--chart-${s.color})` },
              opacity: active && active !== s.name ? 0.35 : 1,
              className: "transition-opacity",
              onPointerEnter: () => setActive(s.name),
            };
            // a circle can't be drawn as one arc, so a single category is a ring
            return slices.length === 1 ? (
              <circle key={s.name} {...common} cx={MIDDLE} cy={MIDDLE} r={(OUTER + INNER) / 2} style={{ fill: "none", stroke: `var(--chart-${s.color})`, strokeWidth: OUTER - INNER }} />
            ) : (
              <path key={s.name} {...common} d={slicePath(...angles[i])} strokeWidth="2" strokeLinejoin="round" className="stroke-white transition-opacity dark:stroke-slate-900" />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-9 text-center">
          <span className="truncate text-xs text-slate-500 dark:text-slate-400">{shown ? t(shown.name) : t("Total spent")}</span>
          <span className="text-sm font-bold">{formatMoney(shown ? shown.amount : total)}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 text-sm">
        {slices.map((s) => (
          <li
            key={s.name}
            onPointerEnter={() => setActive(s.name)}
            onPointerLeave={() => setActive(null)}
            className={"rounded-lg " + (active === s.name ? "bg-slate-100 dark:bg-slate-800" : "")}
          >
            {onPick && s.name !== "Other" ? (
              <button onClick={() => onPick(s.name)} className={rowClass + " min-h-11"}>{row(s)}<Icon name="chevron" className="-rotate-90 text-slate-400 rtl:rotate-90 dark:text-slate-500" /></button>
            ) : (
              <div className={rowClass + (onPick ? " min-h-11 pe-9" : "")}>{row(s)}</div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CategoryPie;
