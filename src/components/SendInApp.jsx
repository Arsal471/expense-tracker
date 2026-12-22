import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { inviteByEmail } from "../data/shares";
import { logNotification } from "../data/notify";
import { sendWhatsApp, useAutoWhatsApp } from "../data/whatsapp";
import { isPhone } from "../utils/phone";
import { showNotice } from "../utils/notice";
import { inputClass, labelClass, primaryButton } from "../constants/styles";
import Icon from "./Icon";
import { t } from "../i18n";

// 💬 One tap, and WhatsApp gets the link without opening. Shows nothing if this user may not send
export function WhatsAppNow({ kind, id, customer }) {
  const { user } = useAuth();
  const on = useAutoWhatsApp(user);
  const [state, setState] = useState(""); // "" | busy | sent | failed
  if (!on || !isPhone(customer.phone)) return null;

  async function send() {
    setState("busy");
    const sent = await sendWhatsApp(user, { kind, id, customer });
    setState(sent ? "sent" : "failed");
    if (sent) showNotice({ text: t("Sent to {0} on WhatsApp", customer.name) });
  }

  return (
    <div className="mt-3">
      <button onClick={send} disabled={state === "busy" || state === "sent"} className={primaryButton + " w-full disabled:opacity-50"}>
        <Icon name="send" /> {state === "busy" ? t("Please wait...") : state === "sent" ? t("Sent on WhatsApp") : t("Send on WhatsApp from here")}
      </button>
      {state === "failed" && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{t("WhatsApp did not take the message. Send it with the buttons below.")}</p>}
    </div>
  );
}

// 📨 The invitation shows up in the other person's own app, under Notifications
export function InviteByEmail({ share, customer }) {
  const { user } = useAuth();
  const [email, setEmail] = useState(share.invited || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(e) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError(t("Enter a valid email"));
    if (address === user.email.toLowerCase()) return setError(t("This is your own email. Enter the email of {0}.", customer.name));
    setBusy(true);
    setError("");
    try {
      await inviteByEmail(share.docId, address);
      logNotification(user.uid, { name: customer.name, customerId: customer.docId, event: "invite", amount: 0, channel: "app" });
      showNotice({ text: t("Invitation sent to {0}", address) });
    } catch (err) {
      console.error("Invite:", err);
      setError(
        err.code === "permission-denied"
          ? t("The database does not allow this yet. Publish the new Firestore rules first.")
          : t("This needs internet. Check your connection and try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} noValidate className="mt-3">
      <label className={labelClass} htmlFor="invite-email">{t("Email {0} uses in this app", customer.name)}</label>
      <div className="flex gap-2">
        <input id="invite-email" type="email" inputMode="email" autoComplete="off" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass + " min-w-0 flex-1"} placeholder="name@example.com" />
        <button type="submit" disabled={busy} className={primaryButton + " disabled:opacity-50"}>{busy ? t("Please wait...") : t("Send")}</button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>
      ) : share.invited === "" ? (
        <p className="mt-2 text-sm font-semibold text-rose-600 dark:text-rose-400">{t("{0} said no to the invitation. You can send it again.", customer.name)}</p>
      ) : (
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {share.invited
            ? t("Sent to {0}. It is in their app under Alerts, also if they make their account later.", share.invited)
            : t("The invitation appears inside their app, under Alerts. No link needed.")}
        </p>
      )}
    </form>
  );
}
