import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useNotifications } from "../hooks/useNotifications";
import { useUserCollection } from "../hooks/useUserCollection";
import { EntryApproval } from "../components/EntryApproval";
import { kindOf, PARTY } from "../utils/khata";
import { daysFromToday, daysLate, formatMoney, formatTime, today } from "../utils/helpers";
import { cardClass, pillClass, secondaryButton } from "../constants/styles";
import { showDone } from "../utils/notice";
import Icon from "../components/Icon";
import { t } from "../i18n";
import Loading from "../components/Loading";

const green = "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
const red = "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300";
const teal = "bg-indigo-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-300";
// [icon, colour] by what happened: green = good or money to get, red = rejected or money to give
const LOOK = {
  invite: ["user", teal], join: ["user", teal], add: ["book", teal], edit: ["edit", teal], withdraw: ["undo", teal],
  accept: ["check", green], reject: ["close", red], remove: ["trash", red],
  payment: ["down", green], lent: ["down", green], borrowed: ["up", red], expense: ["receipt", teal],
};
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

  if (loading) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">{t("Notifications")}</h1>
        {tab === "received" && unread > 0 && (
          <button onClick={() => { markAllRead(); showDone(t("All marked as read")); }} className="min-h-11 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">{t("Mark all as read")}</button>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={() => setTab("received")} aria-pressed={tab === "received"} className={pillClass(tab === "received")}>{unread > 0 ? t("Received ({0})", unread) : t("Received")}</button>
        <button onClick={() => setTab("sent")} aria-pressed={tab === "sent"} className={pillClass(tab === "sent")}>{t("Sent")}</button>
      </div>
      {tab === "received" ? <Received uid={user.uid} list={list} markRead={markRead} /> : <SentLog uid={user.uid} />}
      <Link to="/profile#notifications" className="mx-auto mt-4 flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><Icon name="gear" /> {t("Choose what you are told about")}</Link>
    </div>
  );
}

function Received({ uid, list, markRead }) {
  const khata = useKhata();
  const customers = useUserCollection(uid, "customers");
  if (list.length === 0) return <Empty title={t("Nothing new")} text={t("When a payment is due, or someone answers your entry, you will see it here.")} />;

  // Accept / Reject right here, under the newest line about that entry
  const newest = new Map();
  list.forEach((n) => n.entryId && !newest.has(n.entryId) && newest.set(n.entryId, n.id));
  const waiting = (n) => n.entryId && newest.get(n.entryId) === n.id && khata.items.find((e) => e.docId === n.entryId && e.needsMe);

  const groups = { answer: [], today: [], yesterday: [], earlier: [] };
  const [day, dayBefore] = [today(), daysFromToday(-1)];
  list.forEach((n) => {
    const entry = waiting(n);
    const date = dayOf(n.at);
    const group = entry || n.type === "invite" ? "answer" : date >= day ? "today" : date === dayBefore ? "yesterday" : "earlier";
    groups[group].push({ n, entry });
  });
  const titles = { answer: t("Waiting for your answer"), today: t("Today"), yesterday: t("Yesterday"), earlier: t("Earlier") };

  return Object.keys(groups).filter((key) => groups[key].length > 0).map((key) => (
    <section key={key} className="mt-4">
      <h3 className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">{titles[key]}</h3>
      <ul className={cardClass + " divide-y divide-slate-200 overflow-hidden p-0! dark:divide-slate-800"}>
        {groups[key].map(({ n, entry }) => {
          const party = entry && customers.items.find((c) => c.docId === entry.customerId);
          return (
            <Row key={n.id} n={n} onRead={() => markRead([n.id])}>
              {entry && <EntryApproval entry={entry} name={party?.name || ""} words={PARTY[kindOf(party)]} badge={false} />}
            </Row>
          );
        })}
      </ul>
    </section>
  ));
}

// One line: what happened, when, and the next step as a button. children = Accept / Reject
function Row({ n, onRead, children }) {
  const [icon, color] = LOOK[n.action || n.side || n.type];
  const late = n.due ? daysLate(n.due) : 0;
  return (
    <li className={"px-3 py-2.5 " + (n.unread ? "bg-indigo-50 dark:bg-slate-800/50" : "")}>
      <Link to={n.to} onClick={onRead} className="flex items-start gap-3">
        <span className={"relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg " + color}>
          <Icon name={icon} />
          {n.unread && <span className="absolute end-0 top-0 h-2.5 w-2.5 rounded-full bg-rose-600"><span className="sr-only">{t("Unread")}</span></span>}
        </span>
        <span className={"min-w-0 flex-1 break-words " + (n.unread ? "font-semibold" : "")}>{n.text}</span>
      </Link>
      <div className="flex items-center justify-between gap-3 ps-13">
        <span className={"text-[13px] " + (late > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400")}>
          {late > 0 ? (late === 1 ? t("1 day late") : t("{0} days late", late)) : n.due ? t("Due today") : formatTime(n.at)}
        </span>
        {n.button && <Link to={n.button.to} onClick={onRead} className={secondaryButton + " shrink-0"}>{n.button.label}</Link>}
      </div>
      {children && <div className="ps-13">{children}</div>}
    </li>
  );
}

function SentLog({ uid }) {
  const log = useUserCollection(uid, "notifications");
  const sent = [...log.items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  if (sent.length === 0) return <Empty title={t("Nothing sent yet")} text={t("Messages to others are listed here, with how they were sent.")} />;
  return (
    <ul className={cardClass + " mt-4 divide-y divide-slate-200 p-0! dark:divide-slate-800"}>
      {sent.map((n) => (
        <li key={n.docId} className="flex items-center gap-3 px-3 py-2.5">
          <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg " + teal}><Icon name={n.channel.startsWith("whatsapp") ? "whatsapp" : n.channel === "sms" ? "chat" : "send"} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{n.name}</span>
            <span className="block text-[13px] text-slate-600 dark:text-slate-300">{t(SENT[n.event] || "{0}", formatMoney(n.amount))}</span>
            <span className="block text-[13px] text-slate-500 dark:text-slate-400">{t(CHANNEL[n.channel] || n.channel)} · {formatTime(n.createdAt)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// "2026-12-23" of a moment, in this phone's time
const dayOf = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function Empty({ title, text }) {
  return (
    <div className={cardClass + " mt-4 py-8 text-center"}>
      <span className={"mx-auto grid h-12 w-12 place-items-center rounded-full text-2xl " + teal}><Icon name="bell" /></span>
      <p className="mt-3 text-lg font-bold">{title}</p>
      <p className="mt-1 text-slate-600 dark:text-slate-300">{text}</p>
    </div>
  );
}

export default NotificationsPage;
