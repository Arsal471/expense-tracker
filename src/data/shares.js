// 🤝 Shared khata in Firestore. What is stored and why: utils/shares.js. Who may do what: firestore.rules
//    shares/<sid>                 { owner, members, parties: {uid: customerId}, names, phones, kind, opening, state }
//                                   invited: an email address, the invitation shows up inside that person's app. "" = they said no
//    shares/<sid>/entries/<id>    one entry with its versions and history
//    shares/<sid>/photos/<id>     receipt photos both can see
import { arrayRemove, collection, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { loadAttachment } from "./khata";
import { online } from "./links";
import { counts } from "../utils/khata";
import { showNotice } from "../utils/notice";
import { copiedItem, partyFromShare, shareInfo, toEntry, toValues } from "../utils/shares";
import { t } from "../i18n";

const shareDoc = (sid) => doc(db, "shares", sid);
const entryDoc = (sid, id) => doc(db, "shares", sid, "entries", id);
const privateEntry = (uid, id) => doc(db, "users", uid, "khata", id);

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

// Many writes, 200 at a time
async function writeAll(items, write) {
  for (let i = 0; i < items.length; i += 200) {
    const batch = writeBatch(db);
    items.slice(i, i + 200).forEach((item) => write(batch, item));
    await batch.commit();
  }
}

// ✉️ Make an invitation: a copy of this customer's khata that the other person can join.
// Until they join, the private khata is used as always. old = an invitation that was not finished
export async function createShare(uid, { customer, entries, name, phone, old }) {
  const sid = old?.docId || newId();
  const share = { owner: uid };
  const list = entries.filter((e) => e.customerId === customer.docId && counts(e));
  await online(async () => {
    if (!old) {
      await setDoc(shareDoc(sid), {
        owner: uid, members: [uid], parties: { [uid]: customer.docId }, names: { [uid]: name }, phones: { [uid]: phone },
        ...shareInfo(customer), state: "draft", createdAt: Date.now(),
      });
    }
    await writeAll(list, (batch, e) => batch.set(entryDoc(sid, e.docId), copiedItem(toValues(e, share, uid), uid, e.createdAt)));
    await updateDoc(shareDoc(sid), { state: "open" });
  }, 40000);
}

// 📨 Show an open invitation inside the app of whoever logs in with this email address
export const inviteByEmail = (sid, email) => online(() => updateDoc(shareDoc(sid), { invited: email, invitedAt: Date.now() }));
export const declineInvite = (sid) => online(() => updateDoc(shareDoc(sid), { invited: "" }));

export async function cancelShare(sid) {
  await online(async () => {
    const snap = await getDocs(collection(db, "shares", sid, "entries"));
    await writeAll(snap.docs, (batch, d) => batch.delete(d.ref));
    const batch = writeBatch(db);
    batch.delete(shareDoc(sid));
    await batch.commit();
  }, 40000);
}

// Keeps an open invitation the same as the private khata
export async function mirrorShare(uid, { share, entries }, customer, privateItems) {
  const same = (a, b) => ["type", "amount", "date", "note", "method", "attachmentId", "dueDate"].every((k) => a[k] === b[k]);
  const stored = new Map(entries.map((e) => [e.docId, e]));
  const list = privateItems.filter((e) => e.customerId === customer.docId && counts(e));
  const ids = new Set(list.map((e) => e.docId));
  const writes = [
    ...list
      .map((e) => ({ id: e.docId, item: copiedItem(toValues(e, share, uid), uid, e.createdAt) }))
      .filter(({ id, item }) => !stored.has(id) || !same(stored.get(id).accepted, item.accepted)),
    ...entries.filter((e) => !ids.has(e.docId)).map((e) => ({ id: e.docId })),
  ];
  await writeAll(writes, (batch, { id, item }) => (item ? batch.set(entryDoc(share.docId, id), item) : batch.delete(entryDoc(share.docId, id))));
  const info = shareInfo(customer);
  if (info.opening !== share.opening || info.kind !== share.kind) await updateDoc(shareDoc(share.docId), info);
}

// 👀 What the invited person sees before joining: { share, items } or null if the invitation is gone
export async function loadInvite(sid) {
  const snap = await getDoc(shareDoc(sid)).catch((err) => {
    if (err.code === "permission-denied") return null; // cancelled, or someone already joined
    throw err;
  });
  if (!snap?.exists()) return null;
  const share = { ...snap.data(), docId: sid };
  if (share.state !== "open") return { share, items: [] };
  const entries = await getDocs(collection(db, "shares", sid, "entries"));
  return { share, items: entries.docs.map((d) => ({ ...d.data(), docId: d.id })) };
}

// ✅ Join: a new customer / supplier in my khata, connected to the share. Returns its id
export async function joinShare(uid, share, { name, phone }) {
  const party = doc(collection(db, "users", uid, "customers"));
  await online(async () => {
    const batch = writeBatch(db);
    batch.set(party, { ...partyFromShare(share), createdAt: Date.now() });
    batch.update(shareDoc(share.docId), {
      state: "live", members: [share.owner, uid], joinedAt: Date.now(),
      [`parties.${uid}`]: party.id, [`names.${uid}`]: name, [`phones.${uid}`]: phone,
    });
    await batch.commit();
  });
  return party.id;
}

export const endShare = (uid, sid) => online(() => updateDoc(shareDoc(sid), { state: "ended", endedBy: uid }));

// 📦 After it ended: put everything into my own khata, then leave. Running it twice does no harm
export async function takeHome(uid, { share, entries }) {
  await writeAll(entries, (batch, item) => {
    const e = toEntry(item, share, uid);
    if (e.approval === "deleted") return batch.delete(privateEntry(uid, item.docId));
    if (!e.counted && !e.mine) return; // the other person's entry that I never accepted
    batch.set(privateEntry(uid, item.docId), {
      type: e.type, amount: e.amount, date: e.date, note: e.note, method: e.method, attachmentId: e.attachmentId, dueDate: e.dueDate,
      customerId: e.customerId, createdAt: e.createdAt, reversed: false, noCash: e.noCash,
      ...(e.counted ? { counted: true, approval: "" } : { counted: false, approval: "rejected", reason: "" }),
    });
  });
  const photos = await getDocs(collection(db, "shares", share.docId, "photos"));
  for (const photo of photos.docs) {
    const { dataUrl, createdAt } = photo.data();
    await setDoc(doc(db, "users", uid, "attachments", photo.id), { dataUrl, createdAt });
  }
  await updateDoc(shareDoc(share.docId), { members: arrayRemove(uid) });
}

// ✍️ Saves one step (or a new entry) and resolves to true once it is on the server.
// It shows on this phone straight away, also offline. The server refuses it if the other person changed the entry meanwhile.
export async function saveStep(sid, id, data, isNew = false) {
  try {
    await (isNew ? setDoc(entryDoc(sid, id), data) : updateDoc(entryDoc(sid, id), data));
    return true;
  } catch (err) {
    console.error("Shared khata:", err);
    showNotice({ tone: "error", important: true, text: t("Not saved: the other person changed this entry first. Check it and try again.") });
    return false;
  }
}

// 📎 Photos from before the other person joined are only in the owner's own attachments: copy them, so both can open them.
// What is done is remembered on this phone, so nothing is read twice
export async function sharePhotos(uid, { share, entries }) {
  const key = "photos_" + share.docId;
  const done = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  const ids = entries.map((e) => e.accepted?.attachmentId).filter((id) => id && !done.has(id));
  if (ids.length === 0) return;
  for (const id of new Set(ids)) {
    const ref = doc(db, "shares", share.docId, "photos", id);
    if (!(await getDoc(ref)).exists()) {
      const dataUrl = await loadAttachment(uid, id);
      if (dataUrl) await setDoc(ref, { by: uid, dataUrl, createdAt: Date.now() });
    }
    done.add(id);
  }
  localStorage.setItem(key, JSON.stringify([...done]));
}

export const newEntryId = () => doc(collection(db, "shares")).id;

export function saveSharedPhoto(sid, uid, dataUrl) {
  const ref = doc(collection(db, "shares", sid, "photos"));
  setDoc(ref, { by: uid, dataUrl, createdAt: Date.now() }).catch((err) => console.error("Photo:", err));
  return ref.id;
}

export async function loadSharedPhoto(sid, id) {
  const snap = await getDoc(doc(db, "shares", sid, "photos", id));
  return snap.exists() ? snap.data().dataUrl : null;
}
