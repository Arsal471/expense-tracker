// 💬 Sending on WhatsApp without leaving the app (api/whatsapp.js). Paid, so it is only there for the users
// the owner of the app has allowed. For everyone else the buttons that open WhatsApp stay as they are.
import { useEffect, useState } from "react";
import { logNotification } from "./notify";
import { lang } from "../i18n";

const call = async (user, options) =>
  fetch("/api/whatsapp", { ...options, headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` } });

const answers = {}; // uid → promise, asked once

export function useAutoWhatsApp(user) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let here = true;
    answers[user.uid] ??= call(user).then((r) => r.json()).then((a) => a.on === true);
    answers[user.uid]
      .then((value) => here && setOn(value))
      .catch(() => delete answers[user.uid]); // offline: ask again next time
    return () => { here = false; };
  }, [user]);
  return on;
}

// kind: "invite" (id = share) or "link" (id = token). true = WhatsApp has taken the message
export async function sendWhatsApp(user, { kind, id, customer }) {
  try {
    const answer = await call(user, { method: "POST", body: JSON.stringify({ kind, id, lang }) });
    if (!answer.ok || !(await answer.json()).sent) return false;
  } catch (err) {
    console.error("WhatsApp:", err);
    return false;
  }
  logNotification(user.uid, { name: customer.name, customerId: customer.docId, event: kind, amount: 0, channel: "whatsapp_auto" });
  return true;
}
