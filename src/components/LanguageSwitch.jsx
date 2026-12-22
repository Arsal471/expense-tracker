import { lang, setLang } from "../i18n";
import { pillClass } from "../constants/styles";

// 🌐 Two buttons, each in its own language
function LanguageSwitch() {
  return (
    <div className="flex gap-2">
      {[["en", "English"], ["ur", "اردو"]].map(([code, name]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => lang !== code && setLang(code)} className={pillClass(lang === code) + " min-h-11 px-5"}>
          {name}
        </button>
      ))}
    </div>
  );
}

export default LanguageSwitch;
