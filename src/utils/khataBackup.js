// 💾 Backup / restore of all Khata & business data (not personal entries — those have their own backup).
// Receipt photos are left out to keep the file small.
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { today } from "./helpers";

const COLLECTIONS = ["customers", "khata", "business", "reminders", "recurring", "settings"];

// khata = all entries as this user sees them, so entries shared with another person are in the file too
export async function makeKhataBackup(uid, khata) {
  const data = {};
  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(db, "users", uid, name));
    data[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const shared = khata.filter((e) => e.shareId && e.counted);
  const ids = new Set(shared.map((e) => e.docId));
  data.khata = [
    ...data.khata.filter((e) => !ids.has(e.id) && khata.some((k) => k.docId === e.id)),
    ...shared.map(({ docId, customerId, type, amount, date, note, method, dueDate, createdAt, noCash }) => ({
      id: docId, customerId, type, amount, date, note, method, dueDate, createdAt, noCash, reversed: false,
    })),
  ];
  const file = { app: "budget-tracker-khata", version: 1, exportedAt: new Date().toISOString(), data };
  return new File([JSON.stringify(file, null, 2)], `khata-backup-${today()}.json`, { type: "application/json" });
}

// Restores by document id: existing items are updated, nothing is duplicated, nothing is deleted.
// Returns how many items were restored.
export async function restoreKhataBackup(uid, file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("This file isn't a valid backup");
  }
  if (parsed?.app !== "budget-tracker-khata" || typeof parsed.data !== "object") {
    throw new Error("This isn't a Khata backup file");
  }
  const writes = [];
  COLLECTIONS.forEach((name) => {
    const list = parsed.data[name];
    if (!Array.isArray(list)) return;
    list.forEach((item) => {
      if (!item || typeof item.id !== "string" || !item.id || item.id.includes("/")) return;
      // eslint-disable-next-line no-unused-vars
      const { id, docId, ...rest } = item;
      writes.push([name, id, rest]);
    });
  });
  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach(([name, id, rest]) => batch.set(doc(db, "users", uid, name, id), rest, { merge: true }));
    await batch.commit();
  }
  return writes.length;
}
