import { useMemo } from "react";
import { useKhata } from "../context/KhataContext";
import { saveRead } from "../data/notify";
import { useUserCollection } from "./useUserCollection";
import { buildNotifications, notifyPrefs } from "../utils/notifications";
import { today } from "../utils/helpers";

// 🔔 { list: [{ ..., unread }], unread: how many, markRead(ids), markAllRead(), loading }
export function useNotifications(uid) {
  const khata = useKhata();
  const customers = useUserCollection(uid, "customers");
  const personal = useUserCollection(uid, "expenses");
  const business = useUserCollection(uid, "business");
  const settings = useUserCollection(uid, "settings");
  const loading = [khata, customers, personal, business, settings].some((c) => c.loading);
  const now = today();

  const { list, read } = useMemo(() => {
    if (loading) return { list: [], read: [] };
    const saved = settings.items.find((d) => d.docId === "profile") || {};
    const read = settings.items.find((d) => d.docId === "notices")?.read || [];
    const known = new Set(read);
    const items = buildNotifications({
      uid, groups: khata.groups, invites: khata.invites, customers: customers.items, khata: khata.items, personal: personal.items, business: business.items, prefs: notifyPrefs(saved), today: now,
    });
    return { list: items.map((n) => ({ ...n, unread: !known.has(n.id) })), read };
  }, [loading, uid, khata.groups, khata.invites, khata.items, customers.items, personal.items, business.items, settings.items, now]);

  function markRead(ids) {
    const fresh = ids.filter((id) => !read.includes(id));
    if (fresh.length) saveRead(uid, [...read, ...fresh].slice(-500)); // old ones have left the list long ago
  }

  return { list, loading, unread: list.filter((n) => n.unread).length, markRead, markAllRead: () => markRead(list.map((n) => n.id)) };
}
