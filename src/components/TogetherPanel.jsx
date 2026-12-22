import { useState } from "react";
import { cancelShare, createShare, endShare } from "../data/shares";
import { messageActions } from "../data/notify";
import { joinUrl } from "../utils/shares";
import { showNotice } from "../utils/notice";
import { cardClass, iconButton, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "./Icon";
import { InviteByEmail, WhatsAppNow } from "./SendInApp";
import { ask } from "../utils/ask";
import { t } from "../i18n";

// 🤝 Keep this khata together with the other person: invite, cancel, stop
function TogetherPanel({ uid, customer, entries, settings, share, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { businessName } = settings;
  const businessPhone = settings.businessPhone || settings.phone;
  const state = busy ? "" : share?.state;
  const url = share && joinUrl(share.docId);

  async function run(work) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      console.error("Shared khata:", err);
      setError(
        err.code === "permission-denied"
          ? t("The database does not allow shared khata yet. Publish the new Firestore rules first.")
          : t("This needs internet. Check your connection and try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      showNotice({ text: t("Link copied"), seconds: 3 });
    } catch {
      setError(t("Could not copy. Press and hold the link to copy it."));
    }
  }

  async function cancel() {
    if (await ask({ text: t("Cancel this invitation?"), detail: t("The link will not work any more."), yes: t("Cancel invitation") })) run(() => cancelShare(share.docId));
  }

  async function stop() {
    if (!(await ask({ text: t("Stop keeping this khata together with {0}? You both keep a copy. Entries that are not accepted yet will not count.", customer.name), yes: t("Stop") }))) return;
    run(() => endShare(uid, share.docId));
  }

  const invite = [t("Assalam-o-Alaikum {0},", customer.name), "", t("Let's keep our khata together. Open this link, log in and join:"), url, ...(businessName ? ["", businessName] : [])].join("\n");
  const actions = messageActions(uid, { phone: customer.phone, text: invite, name: customer.name, customerId: customer.docId, event: "invite", amount: 0 });

  return (
    <section className={cardClass}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-lg font-bold">{t("Keep khata together")}</h3>
        <button onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2.5 text-lg text-slate-500 dark:text-slate-400"}><Icon name="close" /></button>
      </div>
      {state === "live" ? (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("You and {0} both keep this khata. A new or changed entry counts only after the other one accepts it.", customer.name)}
          </p>
          <button onClick={stop} className="mt-2 min-h-11 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">{t("Stop keeping it together")}</button>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("{0} joins with their own account. Then you can both add and change entries, and nothing counts until the other one accepts it. Until they join, everything works as before.", customer.name)}
          </p>
          {state === "open" ? (
            <>
              <p className="mt-3 text-sm font-semibold">{t("Waiting for {0} to join", customer.name)}</p>
              <InviteByEmail key={share.docId} share={share} customer={customer} />
              <p className="mt-5 text-sm font-semibold">{t("Or send the link")}</p>
              <p dir="ltr" className="mt-2 rounded-xl bg-slate-100 px-3 py-2.5 text-sm break-all select-all dark:bg-slate-800">{url}</p>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t("Send it only to {0}: the first person who opens it can see this khata and join.", customer.name)}</p>
              <WhatsAppNow key={"wa" + share.docId} kind="invite" id={share.docId} customer={customer} />
              <div className="mt-3 flex flex-wrap gap-2.5">
                {actions.map((a) => (
                  <a key={a.label} href={a.href} onClick={a.onClick} target={a.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={primaryButton + " flex-1 text-center"}>{a.label}</a>
                ))}
                <button onClick={copy} className={secondaryButton + " flex-1"}>{t("Copy link")}</button>
              </div>
              <button onClick={cancel} className="mt-2 min-h-11 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">{t("Cancel invitation")}</button>
            </>
          ) : (
            <button
              disabled={busy}
              onClick={() => run(() => createShare(uid, { customer, entries, name: businessName, phone: businessPhone, old: share }))}
              className={primaryButton + " mt-4 w-full disabled:opacity-50"}
            >
              {busy ? t("Please wait...") : t("Make invitation")}
            </button>
          )}
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </section>
  );
}

export default TogetherPanel;
