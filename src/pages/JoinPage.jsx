import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../data/settings";
import { declineInvite, joinShare, loadInvite } from "../data/shares";
import { useUserCollection } from "../hooks/useUserCollection";
import { findDuplicate, getCustomerBalances, getLedger, PARTY } from "../utils/khata";
import { partyFromShare, toEntry } from "../utils/shares";
import { ask } from "../utils/ask";
import { forgetInvite } from "../utils/invite";
import { formatDate, formatMoney } from "../utils/helpers";
import { cardClass, headingClass, primaryButton, secondaryButton } from "../constants/styles";
import { t } from "../i18n";

// 🤝 /join/<sid>: someone invited me to keep a khata together. See it first, then join
function JoinPage() {
  const { sid } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const settings = useSettings(user);
  const customers = useUserCollection(user.uid, "customers");
  const [state, setState] = useState({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    forgetInvite(); // we are here now
    loadInvite(sid)
      .then((invite) => on && setState(invite ? { ...invite, status: "ready" } : { status: "gone" }))
      .catch((err) => {
        console.error("Invite:", err);
        if (on) setState({ status: "error" });
      });
    return () => { on = false; };
  }, [sid]);

  if (state.status === "loading" || settings.loading) return <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t("Loading...")}</p>;

  const { share, items } = state;
  const mine = share?.parties[user.uid];
  if (!share || share.state !== "open" || mine) {
    return (
      <div className={cardClass + " text-center"}>
        <p>
          {mine
            ? share.state === "open" ? t("This is your own invitation. Send the link to the other person.") : t("You already keep this khata together.")
            : state.status === "error"
              ? t("Could not open the khata. Check your internet and try again.")
              : t("This invitation does not work any more. Ask for a new one.")}
        </p>
        <Link to={mine ? "/khata/" + mine : "/khata"} className="mt-3 inline-block text-indigo-600 hover:underline dark:text-indigo-300">{t("Open Khata")}</Link>
      </div>
    );
  }

  // The khata as I will see it
  const party = { ...partyFromShare(share), docId: "me" };
  const view = { ...share, parties: { ...share.parties, [user.uid]: "me" } };
  const entries = items.map((item) => toEntry(item, view, user.uid));
  const { balance } = getCustomerBalances([party], entries)[0];
  const rows = getLedger(party, entries).reverse();
  const words = PARTY[party.kind];
  const duplicate = findDuplicate(customers.items, party) || findDuplicate(customers.items, { ...party, kind: share.kind });

  async function join() {
    setBusy(true);
    setError("");
    try {
      const id = await joinShare(user.uid, share, { name: settings.businessName, phone: settings.businessPhone || settings.phone });
      navigate("/khata/" + id, { replace: true });
    } catch (err) {
      console.error("Join:", err);
      setError(err.code === "permission-denied" ? t("This invitation does not work any more. Ask for a new one.") : t("This needs internet. Check your connection and try again."));
      setBusy(false);
    }
  }

  // only for an invitation sent to my email: it leaves my notifications and the other person can see it
  async function decline() {
    if (!(await ask({ text: t("Say no to this invitation?"), detail: party.name, yes: t("Say no") }))) return;
    setBusy(true);
    try {
      await declineInvite(sid);
      navigate("/notifications", { replace: true });
    } catch (err) {
      console.error("Decline:", err);
      setError(t("This needs internet. Check your connection and try again."));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className={cardClass}>
        <h2 className="text-lg font-bold">{t("{0} wants to keep a khata together with you", party.name)}</h2>
        <p className="mt-4 text-[15px] text-slate-500 dark:text-slate-400">{balance > 0 ? t("You will get") : balance < 0 ? t("You will give") : t("All settled")}</p>
        <p className={"text-4xl font-extrabold tracking-tighter tabular-nums " + (balance > 0 ? "text-emerald-600 dark:text-emerald-400" : balance < 0 ? "text-rose-600 dark:text-rose-400" : "")}>{formatMoney(Math.abs(balance))}</p>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          {t("By joining you agree with this balance and the entries below. After that, a new or changed entry counts only when you both accept it.")}
        </p>
        {duplicate && (
          <p role="alert" className="mt-3 rounded-xl bg-amber-100 px-4 py-3 text-sm text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
            {t("You already have {0} in your khata. That one stays, so the same money could be counted twice.", duplicate.name)}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <button onClick={join} disabled={busy} className={primaryButton + " flex-1 disabled:opacity-50"}>{busy ? t("Please wait...") : t("Join")}</button>
          <Link to="/khata" className={secondaryButton}>{t("Not now")}</Link>
        </div>
        {share.invited === user.email && (
          <button onClick={decline} disabled={busy} className="mt-2 min-h-11 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">{t("Say no")}</button>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </section>

      <section>
        <h3 className={headingClass}>{t("History ({0})", rows.length)}</h3>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {rows.map((e) => (
            <li key={e.docId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p dir="auto" className="font-semibold break-words">{e.note || t(e.type === "gave" ? words.gaveNote : words.gotNote)}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{[formatDate(e.date), e.method && t(e.method)].filter(Boolean).join(" · ")}</p>
              </div>
              <span dir="ltr" className={"whitespace-nowrap font-semibold tabular-nums " + (e.type === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>{e.type === "gave" ? "−" : "+"}{formatMoney(e.amount)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default JoinPage;
