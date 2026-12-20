// ☁️ Personal entries (income, expenses, savings, loans) in Firestore:
//    users/<uid>/expenses/<id>
import { collection, doc, setDoc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

const col = (uid) => collection(db, "users", uid, "expenses");
const ref = (uid, id) => doc(col(uid), String(id));

// Firestore saves offline too; errors only happen for things like missing permissions
const report = (err) => console.error("Save failed:", err);

export function addEntry(uid, entry) {
  setDoc(ref(uid, entry.id), entry).catch(report);
}

export function updateEntry(uid, id, data) {
  updateDoc(ref(uid, id), data).catch(report);
}

export function deleteEntry(uid, id) {
  deleteDoc(ref(uid, id)).catch(report);
}

// A batch can hold at most 500 writes, so big lists are split into chunks
async function inChunks(list, fn) {
  for (let i = 0; i < list.length; i += 400) {
    const batch = writeBatch(db);
    list.slice(i, i + 400).forEach((item) => fn(batch, item));
    await batch.commit();
  }
}

// Same id → same document, so importing twice never makes duplicates
export function importEntries(uid, entries) {
  return inChunks(entries, (batch, e) => batch.set(ref(uid, e.id), e)).catch(report);
}

export function clearEntries(uid, entries) {
  return inChunks(entries, (batch, e) => batch.delete(ref(uid, e.id))).catch(report);
}

// 📦 One-time move of old data from this browser's localStorage to the cloud.
// Safe to run on several devices: entries keep their ids, so nothing is duplicated.
// The old localStorage copy is kept (renamed) as a safety backup.
export async function migrateLocalEntries(uid, cleanEntry) {
  const doneKey = "migrated_" + uid;
  if (localStorage.getItem(doneKey)) return 0;

  let saved = localStorage.getItem("expenses_" + uid);
  // data from before login existed (key: "expenses")
  if (saved === null) saved = localStorage.getItem("expenses");

  let list;
  try {
    list = saved ? JSON.parse(saved).map(cleanEntry) : [];
  } catch {
    list = [];
  }

  if (list.length > 0) {
    await inChunks(list, (batch, e) => batch.set(ref(uid, e.id), e));
    localStorage.setItem("expenses_backup_" + uid, saved);
  }
  localStorage.removeItem("expenses_" + uid);
  localStorage.removeItem("expenses");
  localStorage.setItem(doneKey, new Date().toISOString());
  return list.length;
}
