import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { saveSeen } from "../data/notify";
import { EntryApproval } from "../components/EntryApproval";
import { eventText } from "../utils/eventText";
import { shareEvents } from "../utils/shares";
import { kindOf, PARTY } from "../utils/khata";
import { formatDate, formatMoney, formatTime } from "../utils/helpers";
import { cardClass, headingClass } from "../constants/styles";
import Icon from "../components/Icon";
import { t } from "../i18n";

const CHANNEL = { push: "Push notification", app: "Inside the app", whatsapp: "WhatsApp (opened)", sms: "SMS (opened)" };
const SENT = {
  add: "New entry of {0}", edit: "Entry changed to {0}", remove: "Asked to delete an entry of {0}", accept: "Accepted an entry of {0}", reject: "Rejected an entry of {0}", loan: "Loan of {0}", loanPayment: "Loan payment of {0}", receipt: "Receipt of {0}", invite: "Invitation to keep the khata together",
};

// 🔔 What waits for me, what others did, and how each message to others was sent
function NotificationsPage() {
  const { user } = useAuth();
  const uid = user.uid;
  const khata = useKhata();
  const customers = useUserCollection(uid, "customers");
  const log = useUserCollection(uid, "notifications");
  const events = useMemo(() => shareEvents(khata.groups, uid).slice(0, 30), [khata.groups, uid]);
  const waiting = khata.items.filter((e) => e.needsMe).sort((a, b) => b.history.at(-1).at - a.history.at(-1).at);
  const sent = [...log.items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
  const party = (id) => customers.items.find((c) => c.docId === id);
  const newest = events[0]?.at || 0;

  useEffect(() => {
    if (newest) saveSeen(uid); // everything on this page counts as seen
  }, [uid, newest]);

  if (khata.loading || customers.loading) return <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t("Loading...")}</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Link to="/khata?filter=due" className={cardClass + " flex items-center gap-3 font-semibold"}>
        <Icon name="send" className="text-xl" /> {t("Payment reminders")}
      </Link>

      <section>
        <h2 className={headingClass}>{t("Waiting for you ({0})", waiting.length)}</h2>
        {waiting.length === 0 && <Empty text={t("Nothing is waiting for your answer.")} />}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {waiting.map((e) => {
            const p = party(e.customerId);
            const words = PARTY[kindOf(p)];
            return (
              <li key={e.docId} className="py-3">
                <Link to={"/khata/" + e.customerId} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p?.name}</span>
                    <span className="block text-[13px] text-slate-500 dark:text-slate-400">{[t(e.type === "gave" ? words.gaveNote : words.gotNote), e.note, formatDate(e.date)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(e.amount)}</span>
                </Link>
                <EntryApproval entry={e} name={p?.name || ""} words={words} />
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className={headingClass}>{t("Latest")}</h2>
        {events.length === 0 && <Empty text={t("When someone you keep a khata with does something, you see it here.")} />}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {events.map((e) => (
            <li key={e.key}>
              <Link to={"/khata/" + e.customerId} className="block py-3">
                <span className="block break-words">{eventText(e)}</span>
                <span className="block text-[13px] text-slate-500 dark:text-slate-400">{formatTime(e.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={headingClass}>{t("Sent")}</h2>
        {sent.length === 0 && <Empty text={t("Messages to others are listed here, with how they were sent.")} />}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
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
      </section>
    </div>
  );
}

const Empty = ({ text }) => <p className="py-4 text-sm text-slate-500 dark:text-slate-400">{text}</p>;

export default NotificationsPage;
