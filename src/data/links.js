// 🔗 Customer links in Firestore (outside users/<uid>, because customers open them without logging in):
//    links/<token>        { owner, customerId, updatedAt, ...linkContent }   written by the owner's app
//    linkReplies/<token>  { owner, answer: "ok" | "wrong", note, balance, seen, at }   written by the customer
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";

const linkDoc = (token) => doc(db, "links", token);
const replyDoc = (token) => doc(db, "linkReplies", token);

// 32 random letters and digits: nobody can guess it
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Offline, Firestore waits for the internet and never answers. A link must really be online (or really be gone).
export function online(work, ms = 12000) {
  if (!navigator.onLine) return Promise.reject(new Error("offline"));
  return Promise.race([work(), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
}

// Live list of this user's links or replies; docId is the token
function useOwned(uid, name) {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, name), where("owner", "==", uid)),
        (snap) => setState({ items: snap.docs.map((d) => ({ ...d.data(), docId: d.id })), loading: false, error: null }),
        (error) => {
          console.error(`Firestore (${name}) error:`, error);
          setState({ items: [], loading: false, error });
        },
      ),
    [uid, name],
  );
  return state;
}
export const useLinks = (uid) => useOwned(uid, "links");
export const useLinkReplies = (uid) => useOwned(uid, "linkReplies");

export async function createLink(uid, customerId, content) {
  const token = newToken();
  await online(() => setDoc(linkDoc(token), { ...content, owner: uid, customerId, updatedAt: Date.now() }));
  return token;
}

// update, not set: a link that was turned off on another phone must not come back
export function updateLink(token, content) {
  updateDoc(linkDoc(token), { ...content, updatedAt: Date.now() }).catch((err) => console.error("Link update failed:", err));
}

export function removeLinks(tokens) {
  return online(() => Promise.all(tokens.flatMap((token) => [deleteDoc(linkDoc(token)), deleteDoc(replyDoc(token))])));
}

export function clearReply(token) {
  deleteDoc(replyDoc(token)).catch((err) => console.error("Delete failed:", err));
}

// 👤 Customer side: { link, reply } or null if the link was turned off
export async function loadLink(token) {
  const [link, reply] = await Promise.all([getDoc(linkDoc(token)), getDoc(replyDoc(token))]);
  return link.exists() ? { link: link.data(), reply: reply.exists() ? reply.data() : null } : null;
}

export async function sendReply(token, link, { answer, note }) {
  const reply = { owner: link.owner, answer, note, balance: link.balance, seen: link.updatedAt };
  await online(() => setDoc(replyDoc(token), { ...reply, at: serverTimestamp() }));
  return reply;
}
