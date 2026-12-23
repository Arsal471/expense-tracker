import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../components/Icon";
import LanguageSwitch from "../components/LanguageSwitch";
import { useAuth } from "../context/AuthContext";
import { formatMoney } from "../utils/helpers";
import { markGuideSeen } from "../utils/tips";
import { cardClass, gaveTint, getTint, gotTint, oweTint, primaryButton, secondaryButton, totalClass } from "../constants/styles";
import { t } from "../i18n";

const SLIDES = [
  { picture: <TotalsPicture />, title: t("Know who owes whom"), text: t("Green is money you will get. Red is money you will give.") },
  { picture: <EntryPicture />, title: t("Write it in a few seconds"), text: t("Tap You gave when you give money or goods. Tap You got when money comes back. The app adds it up.") },
  { picture: <ReminderPicture />, title: t("Ask for your money politely"), text: t("Send a ready message on WhatsApp. Your khata is also saved online, so it is there if you change your phone.") },
];

// 👋 Three screens that say what the app does. Shown once before the first login, and again from Profile
function GuidePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const last = step === SLIDES.length - 1;

  function finish(to) {
    markGuideSeen();
    navigate(to, { replace: true });
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <LanguageSwitch />
        {(user || !last) && (
          <button onClick={() => finish(user ? "/profile" : "/login")} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-indigo-600 hover:bg-slate-100 dark:text-indigo-300 dark:hover:bg-slate-800">
            {user ? t("Close") : t("Skip")}
          </button>
        )}
      </div>

      <div aria-live="polite">
        <div aria-hidden="true" className="mt-6 grid h-52 content-center rounded-3xl bg-indigo-100 px-6 dark:bg-slate-800">{slide.picture}</div>
        <h2 className="mt-6 text-2xl font-bold tracking-tight">{slide.title}</h2>
        <p className="mt-2 min-h-18 text-slate-600 dark:text-slate-300">{slide.text}</p>
      </div>

      <p className="my-5 flex justify-center gap-2">
        <span className="sr-only">{t("{0} of {1}", step + 1, SLIDES.length)}</span>
        {SLIDES.map((s, i) => <span key={s.title} aria-hidden="true" className={"h-2 rounded-full transition-all " + (i === step ? "w-6 bg-indigo-600 dark:bg-indigo-300" : "w-2 bg-slate-300 dark:bg-slate-600")} />)}
      </p>

      {last && !user ? (
        <div className="grid gap-2.5">
          <button onClick={() => finish("/login?new=1")} className={primaryButton + " min-h-11 text-base!"}>{t("Create an account")}</button>
          <button onClick={() => finish("/login")} className={secondaryButton + " min-h-11 text-base!"}>{t("I have an account")}</button>
        </div>
      ) : (
        <div className="flex gap-2.5">
          {step > 0 && <button onClick={() => setStep(step - 1)} className={secondaryButton + " min-h-11 text-base!"}>{t("Back")}</button>}
          <button onClick={() => (last ? finish("/") : setStep(step + 1))} className={primaryButton + " min-h-11 flex-1 text-base!"}>{last ? t("Done") : t("Next")}</button>
        </div>
      )}
    </div>
  );
}

// 🖼️ The pictures are small copies of what the app looks like inside
function TotalsPicture() {
  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        {[[getTint, t("You will get"), 5000], [oweTint, t("You will give"), 2000]].map(([color, label, amount]) => (
          <div key={label} className="rounded-2xl bg-white dark:bg-slate-900">
            <p className={"rounded-2xl px-3 py-2 text-[13px] " + color}>{label}<span className={totalClass}>{formatMoney(amount)}</span></p>
          </div>
        ))}
      </div>
      <div className={cardClass + " flex items-center gap-3 py-3!"}>
        <span className="grid h-10 w-10 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-600 dark:bg-slate-800 dark:text-indigo-200">{t("Ali")[0]}</span>
        <p className="font-semibold">{t("{0} owes you", t("Ali"))} <span className="whitespace-nowrap text-emerald-700 dark:text-emerald-300">{formatMoney(5000)}</span></p>
      </div>
    </div>
  );
}

function EntryPicture() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[[gaveTint, "up", t("You gave"), 500], [gotTint, "down", t("You got"), 200]].map(([color, icon, label, amount]) => (
        <div key={label} className={cardClass + " grid justify-items-center gap-2 text-center"}>
          <span className={"grid h-12 w-12 place-items-center rounded-2xl text-xl " + color}><Icon name={icon} /></span>
          <p className="text-sm font-semibold">{label}<span className={totalClass}>{formatMoney(amount)}</span></p>
        </div>
      ))}
    </div>
  );
}

function ReminderPicture() {
  return (
    <div className={cardClass + " rounded-ee-sm!"}>
      <p>{t("Hello {0}, {1} is left to pay. Please pay when you can.", t("Ali"), formatMoney(5000))}</p>
      <p className="mt-2 text-end text-sm font-semibold text-emerald-700 dark:text-emerald-300"><Icon name="whatsapp" /> WhatsApp</p>
    </div>
  );
}

export default GuidePage;
