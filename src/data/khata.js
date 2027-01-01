// ☁️ Digital Khata data in Firestore:
//    users/<uid>/customers/<customerId>  { name, phone, address, notes, openingBalance, openingType, createdAt }
//    users/<uid>/khata/<txnId>           { customerId, type, amount, date, note, method, createdAt, reversed }
// type: "gave" (you gave udhaar / goods → they owe you more)
//       "got"  (you received money → they owe you less)
// A saved khata entry stays: only its note can change. Older ones may still be "reversed" (kept in history, left out of balances);
// cashbook and business expense entries are still reversed, not deleted.
import { collection, doc, addDoc, setDoc, getDoc, updateDoc, deleteDoc, deleteField } from "firebase/firestore";
import { db } from "../firebase";
import { save, saveQuietly } from "./save";

const customersCol = (uid) => collection(db, "users", uid, "customers");
const khataCol = (uid) => collection(db, "users", uid, "khata");

// doc() makes a new id right away (even offline), so we can open the customer immediately
export function addCustomer(uid, data) {
  const ref = doc(customersCol(uid));
  save(() => setDoc(ref, { ...data, createdAt: Date.now() })); // not awaited: syncs when online
  return ref.id;
}

export function updateCustomer(uid, id, data) {
  save(() => updateDoc(doc(customersCol(uid), id), data));
}

export function deleteCustomer(uid, id) {
  save(() => deleteDoc(doc(customersCol(uid), id)));
}

// 🙈 With entries: gone from the lists, but the record stays. deleted = false brings the person back
export function hideCustomer(uid, id, deleted = true) {
  save(() => updateDoc(doc(customersCol(uid), id), { deletedAt: deleted ? Date.now() : deleteField() }));
}

// ↩️ Undo a delete
export function restoreCustomer(uid, { docId, ...data }) {
  save(() => setDoc(doc(customersCol(uid), docId), data));
}

export function addKhataEntry(uid, data) {
  const ref = doc(khataCol(uid));
  save(() => setDoc(ref, { ...data, reversed: false, createdAt: Date.now() }));
  return ref.id;
}

export function updateKhataEntry(uid, id, data) {
  save(() => updateDoc(doc(khataCol(uid), id), { ...data, updatedAt: Date.now() }));
}

// Only for Undo right after adding. Later an entry stays in the khata
export function deleteKhataEntry(uid, id) {
  save(() => deleteDoc(doc(khataCol(uid), id)));
}

// 💼 Business expenses + cashbook entries: users/<uid>/business/<id>
const businessCol = (uid) => collection(db, "users", uid, "business");

// Returns the id, so that Undo can take it back
export function addBusinessEntry(uid, data) {
  const ref = doc(businessCol(uid));
  save(() => setDoc(ref, { ...data, reversed: false, createdAt: Date.now() }));
  return ref.id;
}

// Only for Undo right after adding. Later an entry is reversed, so it stays in the list
export function undoBusinessEntry(uid, id, attachmentId) {
  save(() => deleteDoc(doc(businessCol(uid), id)));
  if (attachmentId) deleteAttachment(uid, attachmentId);
}

export function reverseBusinessEntry(uid, id) {
  save(() => updateDoc(doc(businessCol(uid), id), { reversed: true, reversedAt: Date.now() }));
}

// The entry counts again
export function restoreBusinessEntry(uid, id) {
  save(() => updateDoc(doc(businessCol(uid), id), { reversed: false, reversedAt: deleteField() }));
}

// 🔔 Reminder history: users/<uid>/reminders/<id> { customerId, channel, amount, createdAt }
export function logReminder(uid, data) {
  saveQuietly(() => addDoc(collection(db, "users", uid, "reminders"), { ...data, createdAt: Date.now() }));
}

// 📎 Receipt pictures: users/<uid>/attachments/<id> { dataUrl, createdAt }
// Stored as small compressed JPEGs inside Firestore, so no paid Firebase Storage plan is needed.
export function saveAttachment(uid, dataUrl) {
  const ref = doc(collection(db, "users", uid, "attachments"));
  save(() => setDoc(ref, { dataUrl, createdAt: Date.now() }));
  return ref.id;
}

export function deleteAttachment(uid, id) {
  saveQuietly(() => deleteDoc(doc(db, "users", uid, "attachments", id)));
}

export async function loadAttachment(uid, id) {
  const snap = await getDoc(doc(db, "users", uid, "attachments", id));
  return snap.exists() ? snap.data().dataUrl : null;
}

// 🔁 Recurring expense templates: users/<uid>/recurring/<id>
export function addRecurring(uid, data) {
  save(() => addDoc(collection(db, "users", uid, "recurring"), { ...data, active: true, createdAt: Date.now() }));
}

export function stopRecurring(uid, id) {
  save(() => updateDoc(doc(db, "users", uid, "recurring", id), { active: false, stoppedAt: Date.now() }));
}

// Undo of stopRecurring
export function continueRecurring(uid, id) {
  save(() => updateDoc(doc(db, "users", uid, "recurring", id), { active: true, stoppedAt: deleteField() }));
}

// merge: an entry that already exists (e.g. was reversed) keeps its other fields
export function writeRecurringEntry(uid, id, data) {
  saveQuietly(() => setDoc(doc(businessCol(uid), id), data, { merge: true }));
}
