// ☁️ Personal entries (income, expenses, savings, loans) in Firestore:
//    users/<uid>/expenses/<id>
import { collection, doc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "../firebase";
import { inChunks } from "./batch";
import { save } from "./save";

const col = (uid) => collection(db, "users", uid, "expenses");
const ref = (uid, id) => doc(col(uid), String(id));

export function addEntry(uid, entry) {
  save(() => setDoc(ref(uid, entry.id), entry));
}

export function updateEntry(uid, id, data) {
  save(() => updateDoc(ref(uid, id), data));
}

export function deleteEntry(uid, id) {
  save(() => deleteDoc(ref(uid, id)));
}

// Same id → same document, so importing twice never makes duplicates
export function importEntries(uid, entries) {
  return save(() => inChunks(entries, (batch, e) => batch.set(ref(uid, e.id), e)));
}

export function clearEntries(uid, entries) {
  return save(() => inChunks(entries, (batch, e) => batch.delete(ref(uid, e.id))));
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
