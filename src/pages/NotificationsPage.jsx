import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useNotifications } from "../hooks/useNotifications";
import { useUserCollection } from "../hooks/useUserCollection";
import { EntryApproval } from "../components/EntryApproval";
import { kindOf, PARTY } from "../utils/khata";
import { formatMoney, formatTime } from "../utils/helpers";
import { headingClass, pillClass } from "../constants/styles";
import Icon from "../components/Icon";
import { t } from "../i18n";

const ICON = { invite: "user", khata: "book", payment: "down", loan: "swap", expense: "receipt" };
const CHANNEL = { whatsapp_auto: "WhatsApp (sent)", push: "Push notification", app: "Inside the app", whatsapp: "WhatsApp (opened)", sms: "SMS (opened)" };
const SENT = {
  add: "New entry of {0}", edit: "Entry changed to {0}", remove: "Asked to delete an entry of {0}", accept: "Accepted an entry of {0}", reject: "Rejected an entry of {0}",
  loan: "Loan of {0}", loanPayment: "Loan payment of {0}", receipt: "Receipt of {0}", link: "Customer link", invite: "Invitation to keep the khata together",
};

// 🔔 All notifications, newest first, and how each message to others was sent
function NotificationsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("received"); // received | sent
  const { list, loading, unread, markRead, markAllRead } = useNotifications(user.uid);

  if (loading) return <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t("Loading...")}</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className={headingClass}>{t("Notifications")}</h2>
        {tab === "received" && unread > 0 && (
          <button onClick={markAllRead} className="min-h-11 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">{t("Mark all as read")}</button>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={() => setTab("received")} aria-pressed={tab === "received"} className={pillClass(tab === "received")}>{t("Received ({0})", list.length)}</button>
        <button onClick={() => setTab("sent")} aria-pressed={tab === "sent"} className={pillClass(tab === "sent")}>{t("Sent")}</button>
      </div>
      {tab === "received" ? <Received uid={user.uid} list={list} markRead={markRead} /> : <SentLog uid={user.uid} />}
    </div>
  );
}

function Received({ uid, list, markRead }) {
  const khata = useKhata();
  const customers = useUserCollection(uid, "customers");
  if (list.length === 0) return <Empty text={t("No notifications yet. Shared khata entries, due payments, due loans and monthly expenses are listed here.")} />;

  // Accept / Reject right here, under the newest line about that entry
  const newest = new Map();
  list.forEach((n) => n.entryId && !newest.has(n.entryId) && newest.set(n.entryId, n.id));
  const waiting = (n) => n.entryId && newest.get(n.entryId) === n.id && khata.items.find((e) => e.docId === n.entryId && e.needsMe);

  return (
    <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
      {list.map((n) => {
        const entry = waiting(n);
        const party = entry && customers.items.find((c) => c.docId === entry.customerId);
        return (
          <li key={n.id} className="py-1.5">
            <Link to={n.to} onClick={() => markRead([n.id])} className={"-mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-900 " + (n.unread ? "font-semibold" : "text-slate-600 dark:text-slate-300")}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 text-lg text-indigo-600 dark:bg-slate-800 dark:text-indigo-300"><Icon name={ICON[n.type]} /></span>
              <span className="min-w-0 flex-1">
                <span className="block break-words">{n.text}</span>
                <span className="block text-[13px] font-normal text-slate-500 dark:text-slate-400">{formatTime(n.at)}</span>
              </span>
              {n.unread && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-rose-600"><span className="sr-only">{t("Unread")}</span></span>}
            </Link>
            {entry && <div className="ps-13 pb-2"><EntryApproval entry={entry} name={party?.name || ""} words={PARTY[kindOf(party)]} /></div>}
          </li>
        );
      })}
    </ul>
  );
}

function SentLog({ uid }) {
  const log = useUserCollection(uid, "notifications");
  const sent = [...log.items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  if (sent.length === 0) return <Empty text={t("Messages to others are listed here, with how they were sent.")} />;
  return (
    <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
      {sent.map((n) => (
        <li key={n.docId} className="flex justify-between gap-3 py-3">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{n.name}</span>
            <span className="block text-[13px] text-slate-500 dark:text-slate-400">{t(SENT[n.event] || "{0}", formatMoney(n.amount))} · {formatTime(n.createdAt)}</span>
          </span>
          <span className="shrink-0 text-[13px] font-semibold">{t(CHANNEL[n.channel] || n.channel)}</span>
        </li>
      ))}
    </ul>
  );
}

const Empty = ({ text }) => <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{text}</p>;

export default NotificationsPage;
