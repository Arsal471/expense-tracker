import { useSyncExternalStore } from "react";
import { t } from "../i18n";

function subscribe(fn) {
  window.addEventListener("online", fn);
  window.addEventListener("offline", fn);
  return () => {
    window.removeEventListener("online", fn);
    window.removeEventListener("offline", fn);
  };
}

// 📴 Tells the user their work is safe while there is no internet
function OfflineBar() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  if (online) return null;
  return (
    <p role="status" className="mb-4 rounded-xl bg-amber-100 px-4 py-2.5 text-sm font-medium text-indigo-900 dark:bg-amber-500/15 dark:text-amber-100">
      {t("No internet. Entries are saved on this device and sync when you are back online.")}
    </p>
  );
}

export default OfflineBar;
