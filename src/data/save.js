import { showDone, showNotice } from "../utils/notice";
import { t } from "../i18n";

// 💾 Runs a Firestore write and tells the user when it was refused.
// Nothing waits for it: offline, Firestore keeps the write on the phone and sends it later, and that is not an error.
const reason = (code) => {
  if (code === "permission-denied" || code === "unauthenticated") return t("Not saved: the server refused it. Log out, log in and try again.");
  if (code === "invalid-argument") return t("Not saved: this is too big. Write less, or use a smaller photo.");
  if (code === "resource-exhausted") return t("Not saved: the app is too busy right now. Try again later.");
  return t("Not saved. Check your internet and try again.");
};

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
      text: reason(err.code),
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
