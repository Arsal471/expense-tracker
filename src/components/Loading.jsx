import { cardClass } from "../constants/styles";
import { t } from "../i18n";

const bar = "rounded-full bg-slate-200 dark:bg-slate-800 ";

// ⏳ Grey shapes where the page will be, while its data is loading
function Loading({ text = t("Loading...") }) {
  return (
    <div role="status">
      <p className="mb-4 text-center text-sm text-slate-500 dark:text-slate-400">{text}</p>
      <div aria-hidden="true" className="mx-auto max-w-2xl animate-pulse space-y-4 motion-reduce:animate-none">
        <div className="grid grid-cols-2 gap-3">
          {[1, 2].map((n) => (
            <div key={n} className={cardClass + " space-y-3"}>
              <div className={bar + "h-3 w-2/3"} />
              <div className={bar + "h-6 w-full"} />
            </div>
          ))}
        </div>
        <div className={cardClass + " space-y-5"}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="flex items-center gap-3">
              <div className={bar + "h-11 w-11 shrink-0"} />
              <div className="flex-1 space-y-2">
                <div className={bar + "h-3 w-1/2"} />
                <div className={bar + "h-3 w-1/3"} />
              </div>
              <div className={bar + "h-4 w-16"} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Loading;
