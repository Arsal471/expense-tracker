// 📇 A copy of the phone's contacts, kept ONLY on this device (never sent to the cloud).
// A web app cannot read the contact list by itself, so it gets in here in one of two ways:
//   - Android Chrome: the phone shows its list once and the user marks who to share (or everyone)
//   - any phone, iPhone too: a .vcf file exported from the phone's contacts app
import { formatPhone, isPhone, phoneMatches } from "./khata";

const key = (uid) => "contacts_" + uid;

export const canReadContacts = () => "contacts" in navigator && "ContactsManager" in window;

// [{ name, phones: ["+923001234567", ...] }], sorted by name
export function readContacts(uid) {
  try {
    return JSON.parse(localStorage.getItem(key(uid))) || [];
  } catch {
    return [];
  }
}

export const clearContacts = (uid) => localStorage.removeItem(key(uid));

// Adds to the list that is there. The same number under the same name is kept once. Returns the new list
export function addContacts(uid, found) {
  const byName = new Map(readContacts(uid).map((c) => [c.name.toLowerCase(), c]));
  found.forEach(({ name, phones }) => {
    const numbers = phones.filter(isPhone).map(formatPhone);
    if (numbers.length === 0) return;
    const title = (name || "").replace(/\s+/g, " ").trim() || numbers[0];
    const old = byName.get(title.toLowerCase());
    byName.set(title.toLowerCase(), { name: old?.name || title, phones: [...new Set([...(old?.phones || []), ...numbers])] });
  });
  const list = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  localStorage.setItem(key(uid), JSON.stringify(list));
  return list;
}

// Opens the phone's own list. [] when the user closed it without choosing
export async function pickFromPhone() {
  const picked = await navigator.contacts.select(["name", "tel"], { multiple: true });
  return picked.map((c) => ({ name: c.name?.[0] || "", phones: c.tel || [] }));
}

const unquote = (text) => {
  const bytes = text.replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
  } catch {
    return text;
  }
};

// vCard 2.1, 3.0 and 4.0: only names and phone numbers are used
export function parseVcf(text) {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .replace(/=\n/g, "") // long quoted-printable lines
    .replace(/\n[ \t]/g, "") // long normal lines
    .split("\n");
  const list = [];
  let card = null;
  lines.forEach((line) => {
    const at = line.indexOf(":");
    if (at < 0) return;
    const [name, ...params] = line.slice(0, at).split(";");
    const field = name.split(".").pop().toUpperCase(); // "item1.TEL" → "TEL"
    const raw = line.slice(at + 1).trim();
    const value = (/QUOTED-PRINTABLE/i.test(params.join(";")) ? unquote(raw) : raw).replace(/\\([,;\\])/g, "$1");
    if (field === "BEGIN") card = { name: "", phones: [] };
    else if (!card) return;
    else if (field === "FN") card.name = value;
    else if (field === "N" && !card.name) card.name = value.split(";").slice(0, 2).reverse().join(" ").trim();
    else if (field === "TEL") card.phones.push(value.replace(/^tel:/i, ""));
    else if (field === "END") {
      list.push(card);
      card = null;
    }
  });
  return list;
}

export function searchContacts(list, text) {
  const q = text.trim().toLowerCase();
  return q ? list.filter((c) => c.name.toLowerCase().includes(q) || c.phones.some((p) => phoneMatches(p, q))) : list;
}
