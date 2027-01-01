import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { useSettings } from "../data/settings";
import { writeRecurringEntry } from "../data/khata";
import { updateLink, useLinks } from "../data/links";
import { mirrorShare, saveStep, sharePhotos, takeHome } from "../data/shares";
import { saveDevice } from "../data/notify";
import { eventText } from "../utils/eventText";
import { newItem, shareEvents, toValues } from "../utils/shares";
import { pendingInvite } from "../utils/invite";
import { showNotice } from "../utils/notice";
import { getPushDevice, showSystemNotification } from "../utils/push";
import { contentKey, linkContent } from "../utils/links";
import { dueRecurring } from "../utils/recurring";
import { applyCurrency } from "../utils/currency";
import { dueLoans, inviteText, notifyPrefs } from "../utils/notifications";
import { counts, getCustomerBalances, kindOf } from "../utils/khata";
import { saveFilesForOffline } from "../utils/offlineFiles";
import { today, formatMoney } from "../utils/helpers";
import { t } from "../i18n";

// ⚙️ Runs quietly while the app is open (renders nothing):
//   1. creates this month's recurring business expenses
//   2. once a day, shows a notification about overdue / due-today payments (if turned on in Settings)
//   3. saves the app's files, so PDFs also work without internet
//   4. keeps the customers' links up to date with the khata
//   5. shared khata: keeps invitations up to date, sends what is only on my side, brings everything home when it ended
//   6. shared khata: tells me what the other person just did, and registers this phone for push notifications
function BackgroundJobs() {
  const { user } = useAuth();
  if (!user?.emailVerified) return null;
  return <Jobs key={user.uid} user={user} />;
}

function Jobs({ user }) {
  const uid = user.uid;
  const recurring = useUserCollection(uid, "recurring");
  const business = useUserCollection(uid, "business");
  const customers = useUserCollection(uid, "customers");
  const khata = useKhata();
  const personal = useUserCollection(uid, "expenses");
  const settings = useSettings(user);
  const links = useLinks(uid);

  // 1. 🔁 Recurring expenses
  useEffect(() => {
    if (recurring.loading || business.loading || recurring.items.length === 0) return;
    const existing = new Set(business.items.map((b) => b.docId));
    dueRecurring(recurring.items, existing, today()).forEach(({ id, data }) => writeRecurringEntry(uid, id, data));
  }, [uid, recurring.loading, recurring.items, business.loading, business.items]);

  // 2. 🔔 Daily payment notification
  const due = useMemo(() => {
    const t = today();
    return getCustomerBalances(customers.items, khata.items).filter(
      (c) => kindOf(c) === "customer" && c.balance > 0 && c.dueDate && c.dueDate <= t,
    );
  }, [customers.items, khata.items]);
  const wants = notifyPrefs(settings.saved);
  const wantsPayments = settings.saved.notifications && wants.payment;
  const wantsLoans = settings.saved.notifications && wants.loan;

  useEffect(() => {
    if (customers.loading || khata.loading || settings.loading) return;
    if (!wantsPayments || due.length === 0) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const key = "notified_" + uid;
    if (localStorage.getItem(key) === today()) return; // already told today
    localStorage.setItem(key, today());

    const total = due.reduce((s, c) => s + c.balance, 0);
    const names = due.slice(0, 3).map((c) => c.name).join(", ") + (due.length > 3 ? "…" : "");
    const title = "🔔 " + (due.length === 1 ? t("1 payment due") : t("{0} payments due", due.length)) + " · " + formatMoney(total);
    showSystemNotification(title, { body: names, tag: "khata-due", data: { url: "/khata" } });
  }, [uid, due, customers.loading, khata.loading, settings.loading, wantsPayments]);

  // the same for loans
  const loansDue = useMemo(() => dueLoans(personal.items, today()), [personal.items]);
  useEffect(() => {
    if (personal.loading || !wantsLoans || loansDue.length === 0) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const key = "notified_loans_" + uid;
    if (localStorage.getItem(key) === today()) return;
    localStorage.setItem(key, today());
    const title = "🔔 " + (loansDue.length === 1 ? t("1 loan due") : t("{0} loans due", loansDue.length));
    showSystemNotification(title, { body: loansDue.slice(0, 3).map((l) => l.person).join(", "), tag: "loans-due", data: { url: "/personal?view=loans" } });
  }, [uid, loansDue, personal.loading, wantsLoans]);

  // 💱 Chosen on another phone: use it here too
  useEffect(() => {
    if (!settings.loading) applyCurrency(settings.saved.currency);
  }, [settings.loading, settings.saved.currency]);

  // 3. 📴 Wait a little so it doesn't slow down opening the app
  useEffect(() => {
    const id = setTimeout(() => saveFilesForOffline().catch((err) => console.error("Offline files:", err)), 4000);
    return () => clearTimeout(id);
  }, []);

  // 4. 🔗 Customer links
  const { businessName, paymentDetails } = settings;
  const ready = ![customers, khata, settings, links].some((c) => c.loading) && !customers.error && !khata.error;
  useEffect(() => {
    if (!ready || links.items.length === 0) return;
    // wait a moment: right after opening, the lists can still be older copies from this phone
    const id = setTimeout(() => {
      links.items.forEach((link) => {
        const customer = customers.items.find((c) => c.docId === link.customerId);
        if (!customer) return;
        const content = linkContent({ customer, entries: khata.items, businessName, paymentDetails });
        if (contentKey(content) !== contentKey(link)) updateLink(link.docId, content);
      });
    }, 1000);
    return () => clearTimeout(id);
  }, [ready, links.items, customers.items, khata.items, businessName, paymentDetails]);

  useSharedJobs({ uid, khata, customers, allowed: settings.saved.notifications, notifications: settings.saved.notifications && wants.khata, banners: wants.khata });
  return null;
}

function useSharedJobs({ uid, khata, customers, allowed, notifications, banners }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { groups, own, invites } = khata;
  const ready = !khata.loading && !customers.loading && !khata.error && !customers.error;

  // 🎟️ They opened an invitation before logging in: take them back to it
  useEffect(() => {
    const invite = pendingInvite();
    if (invite && invite !== pathname) navigate(invite, { replace: true });
    // only once, when the app opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 5. 🤝 One share at a time, a moment after the last change
  const busy = useRef(new Set());
  const failed = useRef(new Set()); // not again until the app is opened next time
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => {
      groups.forEach((group) => {
        const { share } = group;
        const customer = customers.items.find((c) => c.docId === share.parties[uid]);
        if (!group.ready || busy.current.has(share.docId) || failed.current.has(share.docId)) return;
        const run = (work) => {
          busy.current.add(share.docId);
          work()
            .catch((err) => {
              console.error("Shared khata job:", err);
              failed.current.add(share.docId);
            })
            .finally(() => busy.current.delete(share.docId));
        };
        if (share.state === "ended") {
          if (share.endedBy !== uid) showNotice({ text: t("{0} stopped keeping the khata together. You have your own copy.", customer?.name || "") });
          run(() => takeHome(uid, group));
        } else if (share.state === "open" && customer) {
          run(() => mirrorShare(uid, group, customer, own));
        } else if (share.state === "live" && customer) {
          // written offline (or on an old version of the app) while the other person joined: ask them now
          const stored = new Set(group.entries.map((e) => e.docId));
          const missing = own.filter((e) => e.customerId === customer.docId && counts(e) && !stored.has(e.docId) && !failed.current.has(e.docId));
          if (missing.length) {
            run(() => Promise.all(missing.map(async (e) => {
              const ok = await saveStep(share.docId, e.docId, newItem(toValues(e, share, uid), uid, e.createdAt), true);
              if (!ok) failed.current.add(e.docId);
            })));
          } else if (share.owner === uid) {
            run(() => sharePhotos(uid, group));
          }
        }
      });
    }, 1000);
    return () => clearTimeout(id);
  }, [ready, uid, groups, own, customers.items]);

  // 6. 🔔 News from the other person. What is already there when the app opens is not news (the bell shows it)
  const known = useRef(null);
  useEffect(() => {
    if (!ready || groups.some((g) => g.share.state === "live" && !g.ready)) return;
    const events = shareEvents(groups, uid);
    const news = known.current ? events.filter((e) => !known.current.has(e.key)) : [];
    known.current = new Set(events.map((e) => e.key));
    if (news.length === 0 || !banners) return;
    const [latest] = news;
    const text = eventText(latest);
    const url = "/khata/" + latest.customerId + (latest.entryId ? "?show=" + latest.entryId : "");
    if (document.visibilityState === "visible") {
      showNotice({ news: true, text, seconds: 10, action: { label: t("Open"), onClick: () => navigate(url) } });
    } else if (notifications) {
      showSystemNotification("Expense Tracker", { body: text, tag: "khata-" + (latest.entryId || latest.shareId), data: { url } });
    }
  }, [ready, uid, groups, notifications, banners, navigate]);

  // 📨 A new invitation for me, told once on this phone
  useEffect(() => {
    const invite = invites[0];
    if (!ready || !invite) return;
    const key = "invited_" + uid;
    const id = invite.docId + ":" + invite.invitedAt;
    if (localStorage.getItem(key) === id || pathname === "/join/" + invite.docId) return;
    localStorage.setItem(key, id);
    const url = "/join/" + invite.docId;
    if (document.visibilityState === "visible") {
      showNotice({ news: true, text: inviteText(invite), seconds: 12, action: { label: t("Open"), onClick: () => navigate(url) } });
    } else if (allowed) {
      showSystemNotification("Expense Tracker", { body: inviteText(invite), tag: "invite-" + invite.docId, data: { url } });
    }
  }, [ready, uid, invites, allowed, pathname, navigate]);

  // 📲 This phone's push address goes to every live share
  const live = groups.filter((g) => g.share.state === "live").map((g) => g.share.docId).sort().join(",");
  useEffect(() => {
    if (!notifications || !live) return;
    getPushDevice()
      .then((device) => device && Promise.all(live.split(",").map((sid) => saveDevice(sid, uid, device))))
      .catch((err) => console.error("Push:", err));
  }, [uid, live, notifications]);
}

export default BackgroundJobs;
