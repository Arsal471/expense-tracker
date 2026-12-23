// 🛠️ Service worker — makes the app installable and lets it open without internet.
// Change the version when you want every phone to drop its old cache.
const CACHE = "expense-tracker-v7";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

// 1. Install: save the basic files
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting(); // use the new version straight away
});

// 2. Activate: delete caches from older versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 3. Fetch: decide where each request is answered from
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle our own GET requests (Firebase / Google requests go straight to the internet)
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // answers of our own server are never saved

  // Pages: try the internet first (to get updates), fall back to the saved copy when offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("/index.html", copy));
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  // JS / CSS / images: use the saved copy if we have it, otherwise download and save it
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then( // same file, however it was asked for
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          // a missing file comes back as index.html: never save that as a script
          const isPage = (response.headers.get("content-type") || "").includes("text/html");
          if (response.ok && !isPage) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});

// 4. Push: a message from the other person of a shared khata (sent by api/notify.js)
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // no text: still show something, browsers require it
  }
  const { title = "Expense Tracker", body = "", url = "/notifications", tag } = message;
  event.waitUntil(self.registration.showNotification(title, { body, tag, icon: "/icons/icon-192.png", data: { url } }));
});

// 5. Tapping a notification opens (or focuses) the app on the right page
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => "focus" in c);
      if (open) {
        open.navigate(url);
        return open.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
