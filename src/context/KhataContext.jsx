import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { mergeEntries } from "../utils/shares";

// 📒 All khata entries of this user: their own and the ones shared with another person.
// Everything here is live: when the other person adds or accepts something, every screen updates by itself.
const EMPTY = { items: [], removed: [], groups: [], invites: [], loading: true, error: null };
const KhataContext = createContext(EMPTY);

export function KhataProvider({ children }) {
  const { user } = useAuth();
  if (!user?.emailVerified) return children;
  return <LiveKhata key={user.uid} uid={user.uid} email={user.email}>{children}</LiveKhata>;
}

const readDocs = (snap) => snap.docs.map((d) => ({ ...d.data(), docId: d.id }));

function LiveKhata({ uid, email, children }) {
  const own = useUserCollection(uid, "khata");
  const [shares, setShares] = useState({ items: [], loading: true });
  const [entries, setEntries] = useState({}); // sid → { items, fromCache }

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "shares"), where("members", "array-contains", uid)),
        (snap) => setShares({ items: readDocs(snap), loading: false }),
        (error) => {
          // e.g. the new Firestore rules are not published yet: the private khata keeps working
          console.error("Shared khata error:", error);
          setShares({ items: [], loading: false, error });
        },
      ),
    [uid],
  );

  // 📨 Invitations someone sent to my email address
  const [invites, setInvites] = useState([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "shares"), where("invited", "==", email), where("state", "==", "open")),
        (snap) => setInvites(readDocs(snap).filter((s) => s.owner !== uid)),
        (error) => console.error("Invitations error:", error), // the new rules are not published yet
      ),
    [uid, email],
  );

  // a draft may not be on the server yet, and then its entries cannot be read
  const sids = shares.items.filter((s) => s.state !== "draft").map((s) => s.docId).sort().join(",");
  useEffect(() => {
    const stops = {};
    const timers = [];
    const listen = (sid, tries = 0) => {
      stops[sid] = onSnapshot(
        collection(db, "shares", sid, "entries"),
        { includeMetadataChanges: true }, // to know when the list is really from the server
        (snap) => setEntries((all) => ({ ...all, [sid]: { items: readDocs(snap), fromCache: snap.metadata.fromCache } })),
        (error) => {
          console.error("Shared entries error:", error);
          setEntries((all) => ({ ...all, [sid]: { items: all[sid]?.items || [], fromCache: true } }));
          // a listener stops for good after an error
          if (tries < 5) timers.push(setTimeout(() => listen(sid, tries + 1), 3000 * (tries + 1)));
        },
      );
    };
    if (sids) sids.split(",").forEach((sid) => listen(sid));
    return () => {
      timers.forEach(clearTimeout);
      Object.values(stops).forEach((stop) => stop());
    };
  }, [sids]);

  const value = useMemo(() => {
    const groups = shares.items.map((share) => ({
      share,
      entries: entries[share.docId]?.items || [],
      ready: Boolean(entries[share.docId]) && !entries[share.docId].fromCache,
    }));
    // an invitation nobody has joined yet changes nothing
    const active = groups.filter(({ share }) => share.state === "live" || share.state === "ended");
    return {
      ...mergeEntries(own.items, active, uid),
      groups,
      invites,
      own: own.items,
      loading: own.loading || shares.loading || active.some(({ share }) => !entries[share.docId]),
      error: own.error,
      sharesError: shares.error,
    };
  }, [own, shares, entries, invites, uid]);

  return <KhataContext.Provider value={value}>{children}</KhataContext.Provider>;
}

// { items, loading, error } like useUserCollection(uid, "khata"), plus:
//   invites   shares I am invited to by email
//   removed   shared entries deleted by both    groups   [{ share, entries, ready }]    own   only the private entries
// eslint-disable-next-line react-refresh/only-export-components
export const useKhata = () => useContext(KhataContext);
