// 📴 Saves the app's own files (and the PDF maker, which normally loads on first use) for offline use.
// Fetching them is enough: the service worker keeps a copy of everything it downloads.
export async function saveFilesForOffline() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD || !navigator.onLine) return;
  await navigator.serviceWorker.ready;
  await Promise.all([import("./ledgerPdf"), import("./pdfReport"), import("./tablePdf"), import("./khataBackup")]);
  // files downloaded before the service worker started (first visit) are not in its cache yet
  const files = performance
    .getEntriesByType("resource")
    .map((r) => r.name)
    .filter((url) => url.startsWith(location.origin + "/assets/"));
  await Promise.all([...new Set(files)].map((url) => fetch(url)));
}
