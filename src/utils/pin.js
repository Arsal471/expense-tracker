// 🔒 4-digit PIN for this device. Only a salted hash is stored, in localStorage, never the PIN itself.
// It keeps other people from opening the app on this phone; it is not encryption.
const key = (uid) => "pin_" + uid;
const FREE_TRIES = 5;
const WAIT_MS = 30_000; // after 5 wrong tries, wait 30 seconds before each next try

const read = (uid) => {
  try {
    return JSON.parse(localStorage.getItem(key(uid)));
  } catch {
    return null;
  }
};
const write = (uid, data) => localStorage.setItem(key(uid), JSON.stringify(data));
const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hash(pin, salt) {
  const text = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", text.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return toHex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: text.encode(salt), iterations: 200_000 }, base, 256));
}

export const hasPin = (uid) => Boolean(read(uid)?.hash);
export const removePin = (uid) => localStorage.removeItem(key(uid));

export async function setPin(uid, pin) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  write(uid, { salt, hash: await hash(pin, salt), fails: 0, waitUntil: 0 });
}

// → { ok: true } or { ok: false, wait: seconds until the next try }
export async function checkPin(uid, pin) {
  const saved = read(uid);
  if (!saved) return { ok: true };
  const left = saved.waitUntil - Date.now();
  if (left > 0) return { ok: false, wait: Math.ceil(left / 1000) };
  if ((await hash(pin, saved.salt)) === saved.hash) {
    write(uid, { ...saved, fails: 0, waitUntil: 0 });
    return { ok: true };
  }
  const fails = saved.fails + 1;
  const blocked = fails >= FREE_TRIES;
  write(uid, { ...saved, fails, waitUntil: blocked ? Date.now() + WAIT_MS : 0 });
  return { ok: false, wait: blocked ? WAIT_MS / 1000 : 0 };
}
