import { showNotice } from "./notice";
import { t } from "../i18n";

// 📄 Makes a file with a part of the app that loads on first use, e.g. the PDF maker. true = it worked.
// After an update of the app that part can be gone for a page that is still open: loading the page again helps.
export async function makeFile(work) {
  try {
    await work();
    return true;
  } catch (err) {
    console.error("File:", err);
    showNotice(
      navigator.onLine
        ? { tone: "error", important: true, seconds: 15, text: t("The file could not be made. Load the app again, then try once more."), action: { label: t("Load again"), onClick: () => window.location.reload() } }
        : { tone: "error", important: true, text: t("The file could not be made. Check the internet and try again.") },
    );
    return false;
  }
}
