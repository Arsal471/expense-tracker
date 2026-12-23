import { t } from "../i18n";

const STATUS = {
  pending: [t("Pending"), "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"],
  accepted: [t("Accepted"), "bg-indigo-100 text-indigo-700 dark:bg-slate-800 dark:text-indigo-200"],
  rejected: [t("Rejected"), "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"],
  settled: [t("Settled"), "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"],
};

// 🏷️ <Badge status="pending" />: the same word and colour for a status on every screen
function Badge({ status }) {
  const [label, color] = STATUS[status];
  return <span className={"inline-block shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold " + color}>{label}</span>;
}

export default Badge;
