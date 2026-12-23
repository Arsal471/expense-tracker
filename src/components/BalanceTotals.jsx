import { Link } from "react-router-dom";
import Icon from "./Icon";
import { formatMoney } from "../utils/helpers";
import { getKhataTotals } from "../utils/khata";
import { getTint, oweTint } from "../constants/styles";
import { t } from "../i18n";

// 💰 "You will get" and "You will give". A tap shows only those people in the khata.
// list = getCustomerBalances(...), filter = what the khata shows now ("lena" | "dena" | ...)
function BalanceTotals({ list, filter }) {
  const totals = getKhataTotals(list);
  const get = list.filter((c) => c.balance > 0).length;
  const give = list.filter((c) => c.balance < 0).length;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Total to="/khata?filter=lena" on={filter === "lena"} icon="down" label={t("You will get")} amount={totals.receivable} color={getTint} note={get === 0 ? t("Nobody yet") : get === 1 ? t("From 1 person") : t("From {0} people", get)} />
      <Total to="/khata?filter=dena" on={filter === "dena"} icon="up" label={t("You will give")} amount={totals.payable} color={oweTint} note={give === 0 ? t("Nobody yet") : give === 1 ? t("To 1 person") : t("To {0} people", give)} />
    </div>
  );
}

// One of the two boxes. on = its list is the one on the screen
export function Total({ to, on, icon, label, amount, note, color }) {
  return (
    <Link to={to} aria-current={on || undefined} className={"min-w-0 rounded-2xl px-3.5 py-2.5 transition hover:brightness-95 " + color + (on ? " ring-2 ring-current" : "")}>
      <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon name={icon} /> {label}</span>
      <span className="block text-xl leading-tight font-extrabold tracking-tight break-words tabular-nums">{formatMoney(amount)}</span>
      <span className="block text-[13px]">{note}</span>
    </Link>
  );
}

export default BalanceTotals;
