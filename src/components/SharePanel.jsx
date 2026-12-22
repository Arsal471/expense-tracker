import { useState } from "react";
import { clearReply, createLink, removeLinks } from "../data/links";
import { linkContent, linkMessage, linkUrl } from "../utils/links";
import { whatsAppLink } from "../utils/khata";
import { formatMoney } from "../utils/helpers";
import { showNotice } from "../utils/notice";
import { cardClass, iconButton, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "./Icon";
import { WhatsAppNow } from "./SendInApp";
import { ask } from "../utils/ask";
import { t } from "../i18n";

// 🔗 Make, send and turn off the customer's khata link
function SharePanel({ uid, customer, entries, settings, tokens, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const token = busy ? "" : tokens[0]; // while saving, the link is not online yet
  const url = token && linkUrl(token);
  const { businessName, paymentDetails } = settings;

  async function run(work) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      console.error("Link:", err);
      setError(
        err.code === "permission-denied"
          ? t("The database does not allow links yet. Publish the new Firestore rules first.")
          : t("This needs internet. Check your connection and try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    if (!(await ask({ text: t("Turn off this link? {0} will not be able to open it any more.", customer.name), yes: t("Turn off link") }))) return;
    run(() => removeLinks(tokens));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      showNotice({ text: t("Link copied"), seconds: 3 });
    } catch {
      setError(t("Could not copy. Press and hold the link to copy it."));
    }
  }

  return (
    <section className={cardClass}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-lg font-bold">{t("Customer link")}</h3>
        <button onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2.5 text-lg text-slate-500 dark:text-slate-400"}><Icon name="close" /></button>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {t("{0} can open this link to see their entries and balance, and tell you if it is right or wrong. They cannot change anything.", customer.name)}
      </p>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {t("Anyone who has the link can open it. The descriptions you write on entries are visible too.")}
      </p>

      {token ? (
        <>
          <p dir="ltr" className="mt-4 rounded-xl bg-slate-100 px-3 py-2.5 text-sm break-all select-all dark:bg-slate-800">{url}</p>
          <WhatsAppNow key={token} kind="link" id={token} customer={customer} />
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {customer.phone && (
              <a href={whatsAppLink(customer.phone, linkMessage({ name: customer.name, businessName, url }))} target="_blank" rel="noreferrer" className={primaryButton + " text-center"}>
                <Icon name="chat" /> {t("Send on WhatsApp")}
              </a>
            )}
            <button onClick={copy} className={secondaryButton + (customer.phone ? "" : " col-span-2")}>{t("Copy link")}</button>
          </div>
          <button onClick={turnOff} className="mt-2 min-h-11 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">{t("Turn off link")}</button>
        </>
      ) : (
        <button
          disabled={busy}
          onClick={() => run(() => createLink(uid, customer.docId, linkContent({ customer, entries, businessName, paymentDetails })))}
          className={primaryButton + " mt-4 w-full disabled:opacity-50"}
        >
          {busy ? t("Please wait...") : t("Make link")}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </section>
  );
}

// 💬 What the customer answered through the link
export function LinkReply({ name, reply, balance }) {
  const wrong = reply.answer === "wrong";
  return (
    <section className={"rounded-2xl p-4 " + (wrong ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300")}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">{wrong ? t("{0} says the khata is wrong", name) : t("{0} says the khata is right", name)}</p>
        <button onClick={async () => (await ask({ text: t("Remove this answer from {0}?", name), detail: reply.note, yes: t("Remove") })) && clearReply(reply.docId)} className="-my-2.5 min-h-11 shrink-0 text-sm font-semibold underline">{t("Remove")}</button>
      </div>
      {reply.note && <p dir="auto" className="mt-1 text-sm break-words">{reply.note}</p>}
      {reply.balance !== balance && <p className="mt-1 text-sm">{t("The balance was {0} at that time.", formatMoney(Math.abs(reply.balance)))}</p>}
    </section>
  );
}

export default SharePanel;
