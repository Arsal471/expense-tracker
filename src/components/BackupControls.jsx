import { useRef, useState } from "react";
import { makeBackupFile, readBackupFile } from "../utils/backup";
import { formatDate, today } from "../utils/helpers";
import { showDone, showNotice } from "../utils/notice";
import { OptionList } from "./KhataActions";
import { t } from "../i18n";

// 💾 Two lines of the "More" menu: save a backup file of all entries, or restore one. onDone closes the menu.
// Restore MERGES: entries already in the app (same id) are skipped, so nothing is duplicated or lost.
function BackupControls({ uid, entries, onImport, onDone }) {
  const fileInput = useRef(null);
  const lastKey = "lastBackup_" + uid;
  const [lastBackup] = useState(() => localStorage.getItem(lastKey));

  // The menu would cover the message, so it closes first
  function show(text, ok = true) {
    onDone();
    if (ok) showDone(text);
    else showNotice({ text: t(text), tone: "error" });
  }

  // 💻 Normal file download (works everywhere)
  function download(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link); // some phones need the link to be on the page
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleBackup() {
    const file = makeBackupFile(entries);
    let how = "downloaded";

    try {
      // 📱 Try the phone's share sheet first (WhatsApp, Drive...)
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t("Expense Tracker backup") });
        how = "shared";
      } else {
        download(file);
      }
    } catch (err) {
      if (err.name === "AbortError") return; // user closed the share sheet — not an error
      // Some browsers refuse to share .json files → just download it instead
      try {
        download(file);
      } catch {
        show(t("Could not save the backup"), false);
        return;
      }
    }

    localStorage.setItem(lastKey, today());
    show(
      how === "shared"
        ? t("Backup shared ({0} entries)", entries.length)
        : t("Backup downloaded ({0} entries). Check your Downloads folder", entries.length),
    );
  }

  async function handleFile(e) {
    const file = e.target.files[0];
    e.target.value = ""; // allow picking the same file again later
    if (!file) return;

    try {
      const backup = await readBackupFile(file);
      const existing = new Set(entries.map((x) => x.id));
      const fresh = backup.filter((x) => !existing.has(x.id));

      if (fresh.length === 0) {
        show(t("Nothing new — all {0} entries are already here", backup.length));
        return;
      }
      onImport(fresh);
      show(t("Restored {0} entries", fresh.length));
    } catch (err) {
      show(err.message, false);
    }
  }

  // 🔔 nudge if the last backup is older than 7 days
  const daysSince = lastBackup
    ? Math.floor((new Date(today()) - new Date(lastBackup)) / 86400000)
    : null;
  const stale = entries.length > 0 && (daysSince === null || daysSince > 7);

  const last = !lastBackup
    ? t("Saved in the cloud. A backup file is an extra copy.")
    : stale ? t("Last backup: {0}. Time for a new one!", formatDate(lastBackup)) : t("Last backup: {0}", formatDate(lastBackup));

  return (
    <>
      <OptionList
        options={[
          ...(entries.length > 0 ? [{ icon: "download", title: t("Save a backup"), text: last, onClick: handleBackup }] : []),
          { icon: "upload", title: t("Restore a backup"), text: t("Adds what is missing. Nothing is deleted."), onClick: () => fileInput.current.click() },
        ]}
      />
      <input ref={fileInput} type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
    </>
  );
}

export default BackupControls;
