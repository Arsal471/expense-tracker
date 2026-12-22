import { t } from "../i18n";

// Shown at the top of a page when Firestore says no
function CloudError({ error }) {
  if (!error) return null;
  return (
    <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
      {t("Could not reach the cloud database ({0}). Check that Firestore is enabled and its rules are published.", error.code)}
    </p>
  );
}

export default CloudError;
