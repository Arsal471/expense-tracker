import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

// ☁️ Live list of documents in users/<uid>/<name>.
// Updates by itself whenever data changes (on this device or another one).
// Each item gets its Firestore document id as `docId`.
export function useUserCollection(uid, name) {
  const [state, setState] = useState({ items: [], loading: true, error: null });

  useEffect(() => {
    const ref = collection(db, "users", uid, name);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        setState({
          items: snap.docs.map((d) => ({ ...d.data(), docId: d.id })),
          loading: false,
          error: null,
        });
      },
      (error) => {
        console.error(`Firestore (${name}) error:`, error);
        setState((s) => ({ ...s, loading: false, error }));
      },
    );
    return unsubscribe; // 🧹 stop listening when the page closes
  }, [uid, name]);

  return state;
}
