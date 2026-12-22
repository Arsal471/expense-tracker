// 📲 Push notifications on this phone (they arrive even when the app is closed).
// VITE_VAPID_PUBLIC_KEY missing = push is not set up: people still see everything inside the app.
import { lang } from "../i18n";

const PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

const keyBytes = (key) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const registration = () => navigator.serviceWorker?.getRegistration();

// The phone's push address as { id, subscription, lang }, or null when push cannot work here
export async function getPushDevice() {
  if (!PUBLIC_KEY || !("PushManager" in window) || Notification.permission !== "granted") return null;
  const reg = await registration();
  if (!reg) return null;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) }));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
  const id = Array.from(new Uint8Array(hash).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return { id, subscription: JSON.stringify(sub), lang };
}

// Turned off, or logged out: this phone must not get this user's messages any more
export async function stopPush() {
  try {
    const sub = await (await registration())?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  } catch (err) {
    console.error("Push:", err);
  }
}

// A notification from the open app itself. Same tag = it replaces the push about the same thing
export async function showSystemNotification(title, options) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const full = { icon: "/icons/icon-192.png", ...options };
  const reg = await registration(); // phones need the service worker to show notifications
  if (reg) reg.showNotification(title, full);
  else new Notification(title, full);
}
