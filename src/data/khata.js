// ☁️ Digital Khata data in Firestore:
//    users/<uid>/customers/<customerId>  { name, phone, address, notes, openingBalance, openingType, createdAt }
//    users/<uid>/khata/<txnId>           { customerId, type, amount, date, note, method, createdAt, reversed }
// type: "gave" (you gave udhaar / goods → they owe you more)
//       "got"  (you received money → they owe you less)
// Entries are never deleted: a mistake is "reversed" (kept in history, left out of balances).
import { collection, doc, addDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "../firebase";

const customersCol = (uid) => collection(db, "users", uid, "customers");
const khataCol = (uid) => collection(db, "users", uid, "khata");

const report = (err) => console.error("Save failed:", err);

// doc() makes a new id right away (even offline), so we can open the customer immediately
export function addCustomer(uid, data) {
  const ref = doc(customersCol(uid));
  setDoc(ref, { ...data, createdAt: Date.now() }).catch(report); // not awaited: syncs when online
  return ref.id;
}

export function updateCustomer(uid, id, data) {
  updateDoc(doc(customersCol(uid), id), data).catch(report);
}

export function deleteCustomer(uid, id) {
  deleteDoc(doc(customersCol(uid), id)).catch(report);
}

export function addKhataEntry(uid, data) {
  addDoc(khataCol(uid), { ...data, reversed: false, createdAt: Date.now() }).catch(report);
}

export function reverseKhataEntry(uid, id) {
  updateDoc(doc(khataCol(uid), id), { reversed: true, reversedAt: Date.now() }).catch(report);
}

// 💼 Business expenses + cashbook entries: users/<uid>/business/<id>
const businessCol = (uid) => collection(db, "users", uid, "business");

export function addBusinessEntry(uid, data) {
  addDoc(businessCol(uid), { ...data, reversed: false, createdAt: Date.now() }).catch(report);
}

export function reverseBusinessEntry(uid, id) {
  updateDoc(doc(businessCol(uid), id), { reversed: true, reversedAt: Date.now() }).catch(report);
}
