// 🔔 Telling the other person, in this order:
//   1. they have an account and share this khata → push notification, and it is always inside their app too
//   2. no account → a ready WhatsApp message     3. not on WhatsApp → the same message as SMS
// 2 and 3 open the user's own app and THEY press Send (free, and nothing is sent behind their back).
// Every message is logged: users/<uid>/notifications/<id> { name, customerId, entryId, event, amount, channel, createdAt }
//   channel: "push" | "app" (only inside their app) | "whatsapp" | "sms" (the message was opened there)
import { addDoc, collection, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { smsLink, toWhatsAppNumber, whatsAppLink } from "../utils/khata";
import { t } from "../i18n";

export function logNotification(uid, data) {
  addDoc(collection(db, "users", uid, "notifications"), { ...data, createdAt: Date.now() }).catch((err) => console.error("Log failed:", err));
}

// Someone with an account. Call it after the entry is on the server
export async function notifyMember(user, { shareId, entryId, ...log }) {
  let sent = 0;
  try {
    const response = await fetch("/api/notify", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ shareId, entryId }),
    });
    if (response.ok) sent = (await response.json()).sent || 0;
  } catch (err) {
    console.error("Push:", err); // no problem: they see it inside the app
  }
  logNotification(user.uid, { ...log, entryId, channel: sent > 0 ? "push" : "app" });
}

// Someone without an account: buttons for showNotice({ actions }), WhatsApp first. [] if there is no number.
// log = { name, customerId?, entryId?, event, amount }. Works for anything about a person: khata, loans...
export function messageActions(uid, { phone, text, ...log }) {
  if (!toWhatsAppNumber(phone)) return [];
  return [
    { label: "WhatsApp", href: whatsAppLink(phone, text), onClick: () => logNotification(uid, { ...log, channel: "whatsapp" }) },
    { label: t("SMS"), href: smsLink(phone, text), onClick: () => logNotification(uid, { ...log, channel: "sms" }) },
  ];
}

export function saveDevice(sid, uid, { id, subscription, lang }) {
  return setDoc(doc(db, "shares", sid, "devices", id), { uid, subscription, lang });
}

// Which notifications were read: settings/notices { read: [ids] }, the same on every phone
export function saveRead(uid, read) {
  setDoc(doc(db, "users", uid, "settings", "notices"), { read }).catch((err) => console.error("Save failed:", err));
}
