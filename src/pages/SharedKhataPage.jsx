import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { loadLink, sendReply } from "../data/links";
import { linkRows } from "../utils/links";
import { formatDate, formatMoney } from "../utils/helpers";
import { cardClass, headingClass, inputClass, labelClass, primaryButton, secondaryButton } from "../constants/styles";
import LanguageSwitch from "../components/LanguageSwitch";
import Logo from "../components/Logo";
import { showCurrency } from "../utils/currency";
import { t } from "../i18n";

// 👤 The page a customer sees from their link: read-only khata, and "right / wrong". No login.
function SharedKhataPage() {
  const { token } = useParams();
  const [state, setState] = useState({ status: "loading" }); // loading | ready | gone | error
  const [writing, setWriting] = useState(false); // explaining what is wrong
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let left = false;
    loadLink(token)
      .then((found) => {
        if (left) return;
        if (found) showCurrency(found.link.currency || "PKR");
        setState(found ? { status: "ready", ...found } : { status: "gone" });
      })
      .catch((err) => {
        console.error("Link:", err);
        if (!left) setState({ status: "error" });
      });
    return () => { left = true; };
  }, [token]);

  const { status, link, reply } = state;
  const answered = reply && reply.seen === link.updatedAt; // the khata has not changed since the answer

  async function answer(value) {
    setBusy(true);
    setError("");
    try {
      const sent = await sendReply(token, link, { answer: value, note: value === "wrong" ? note.trim() : "" });
      setState({ ...state, reply: sent });
      setWriting(false);
    } catch (err) {
      console.error("Reply:", err);
      setError(t("Could not send. Check your internet and try again."));
    } finally {
      setBusy(false);
    }
  }

  const rows = link ? linkRows(link) : [];

  return (
    <div className="mx-auto max-w-xl px-5 pt-[max(1.1rem,env(safe-area-inset-top))] pb-12">
      <header className="mb-6 flex items-center gap-3">
        <Logo />
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{link?.businessName || "Budget Khata"}</h1>
      </header>

      {status !== "ready" ? (
        <p className="py-16 text-center text-slate-500 dark:text-slate-400">
          {status === "loading"
            ? t("Loading khata...")
            : status === "gone"
              ? t("This link does not work any more. Ask the shop for a new one.")
              : t("Could not open the khata. Check your internet and try again.")}
        </p>
      ) : (
        <main className="space-y-6">
          <section>
            <p className="font-semibold">{t("Khata of {0}", link.name)}</p>
            <p className="mt-4 text-[15px] text-slate-500 dark:text-slate-400">
              {link.balance > 0 ? t("You have to pay") : link.balance < 0 ? t("You will get back") : t("All settled")}
            </p>
            <p className={"text-5xl leading-tight font-extrabold tracking-tighter tabular-nums " + (link.balance > 0 ? "text-rose-600 dark:text-rose-400" : link.balance < 0 ? "text-emerald-600 dark:text-emerald-400" : "")}>
              {formatMoney(Math.abs(link.balance))}
            </p>
            {link.balance > 0 && link.paymentDetails && (
              <p className="mt-2 text-sm"><bdi>{t("Pay here: {0}", link.paymentDetails)}</bdi></p>
            )}
          </section>

          <section className={cardClass}>
            {answered && !writing ? (
              <>
                <p className="font-semibold">{reply.answer === "ok" ? t("You said this khata is right.") : t("You said this khata is wrong.")}</p>
                {reply.note && <p dir="auto" className="mt-1 text-sm break-words text-slate-500 dark:text-slate-400">{reply.note}</p>}
                <button onClick={() => setState({ ...state, reply: null })} className="mt-1 min-h-11 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">{t("Change answer")}</button>
              </>
            ) : writing ? (
              <form onSubmit={(e) => { e.preventDefault(); answer("wrong"); }}>
                <label htmlFor="wrong-note" className={labelClass}>{t("What is wrong? (optional)")}</label>
                <textarea id="wrong-note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} placeholder={t("e.g. I paid Rs 500 on 10 December")} autoFocus />
                <div className="mt-3 flex gap-2">
                  <button disabled={busy} className={primaryButton + " flex-1 disabled:opacity-50"}>{busy ? t("Please wait...") : t("Send")}</button>
                  <button type="button" onClick={() => setWriting(false)} className={secondaryButton}>{t("Cancel")}</button>
                </div>
              </form>
            ) : (
              <>
                <p className="font-semibold">{t("Is this khata right?")}</p>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button disabled={busy} onClick={() => answer("ok")} className={primaryButton + " min-h-12 disabled:opacity-50"}>{t("Yes, right")}</button>
                  <button disabled={busy} onClick={() => setWriting(true)} className={secondaryButton + " min-h-12"}>{t("No, wrong")}</button>
                </div>
              </>
            )}
            {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          </section>

          <section>
            <h2 className={headingClass}>{t("History ({0})", rows.length)}</h2>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p dir="auto" className="font-semibold break-words rtl:text-right ltr:text-left">{e.note || (e.type === "gave" ? t("Taken on udhaar") : t("You paid"))}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {[formatDate(e.date), e.note && (e.type === "gave" ? t("Taken on udhaar") : t("You paid")), e.method && t(e.method), t("bal {0}", formatMoney(e.running))].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span dir="ltr" className={"whitespace-nowrap font-semibold tabular-nums " + (e.type === "gave" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                    {e.type === "gave" ? "+" : "−"}{formatMoney(e.amount)}
                  </span>
                </li>
              ))}
              {link.opening !== 0 && (
                <li className="flex justify-between gap-3 py-3 text-slate-500 dark:text-slate-400">
                  <span>{t("Earlier balance")}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(link.opening)}</span>
                </li>
              )}
            </ul>
          </section>
        </main>
      )}

      <footer className="mt-8 flex justify-center"><LanguageSwitch /></footer>
    </div>
  );
}

export default SharedKhataPage;
