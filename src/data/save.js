import { showDone, showNotice } from "../utils/notice";
import { t } from "../i18n";

// 💾 Runs a Firestore write and tells the user when it was refused.
// Nothing waits for it: offline, Firestore keeps the write on the phone and sends it later, and that is not an error.
let failed = []; // the writes "Try again" runs once more

export async function save(write) {
  try {
    await write();
    return true;
  } catch (err) {
    console.error("Save failed:", err);
    const list = [...failed, write]; // one tap may save two things, e.g. an entry and its photo
    showNotice({
      tone: "error",
      important: true,
      text: t("Not saved. Check your internet and try again."),
      seconds: 15,
      action: { label: t("Try again"), onClick: retry },
      onExpire: () => { failed = []; },
    });
    failed = list; // after showNotice: it closes the old message, which empties the list
    return false;
  }
}

async function retry() {
  const list = failed;
  failed = [];
  const results = await Promise.all(list.map(save));
  if (results.every(Boolean)) showDone(t("Saved"));
}

// For things the user did not ask for just now (history, clean-up): no message, only the console
export const saveQuietly = (write) => write().catch((err) => console.error("Save failed:", err));
