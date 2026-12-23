import { primaryButton } from "../constants/styles";
import { t } from "../i18n";

// Shown at the top of a page when Firestore says no. The technical reason is in the console (hooks/useUserCollection.js)
function CloudError({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="mb-4 rounded-2xl bg-rose-50 p-4 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
      <p className="font-semibold">{t("Your data could not be loaded.")}</p>
      <p className="mt-1 text-sm">{t("Check your internet, then try again. Nothing is deleted.")}</p>
      <button onClick={() => window.location.reload()} className={primaryButton + " mt-3"}>{t("Try again")}</button>
    </div>
  );
}

export default CloudError;
