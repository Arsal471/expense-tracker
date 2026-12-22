import { useEffect, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { useSettings } from "../data/settings";
import { writeRecurringEntry } from "../data/khata";
import { updateLink, useLinks } from "../data/links";
import { contentKey, linkContent } from "../utils/links";
import { dueRecurring } from "../utils/recurring";
import { getCustomerBalances, kindOf } from "../utils/khata";
import { saveFilesForOffline } from "../utils/offlineFiles";
import { today, formatMoney } from "../utils/helpers";
import { t } from "../i18n";

// ⚙️ Runs quietly while the app is open (renders nothing):
//   1. creates this month's recurring business expenses
//   2. once a day, shows a notification about overdue / due-today payments (if turned on in Settings)
//   3. saves the app's files, so PDFs also work without internet
//   4. keeps the customers' links up to date with the khata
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
  const khata = useUserCollection(uid, "khata");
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

  useEffect(() => {
    if (customers.loading || khata.loading || settings.loading) return;
    if (!settings.saved.notifications || due.length === 0) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const key = "notified_" + uid;
    if (localStorage.getItem(key) === today()) return; // already told today
    localStorage.setItem(key, today());

    const total = due.reduce((s, c) => s + c.balance, 0);
    const names = due.slice(0, 3).map((c) => c.name).join(", ") + (due.length > 3 ? "…" : "");
    const title = "🔔 " + (due.length === 1 ? t("1 payment due") : t("{0} payments due", due.length)) + " · " + formatMoney(total);
    const options = { body: names, icon: "/icons/icon-192.png", tag: "khata-due", data: { url: "/khata" } };
    // phones need the service worker to show notifications
    navigator.serviceWorker?.getRegistration().then((reg) => {
      if (reg) reg.showNotification(title, options);
      else new Notification(title, options);
    });
  }, [uid, due, customers.loading, khata.loading, settings.loading, settings.saved.notifications]);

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

  return null;
}

export default BackgroundJobs;
