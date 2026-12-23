// 💬 Vercel function: sends an invitation or a customer link on WhatsApp by itself (Meta WhatsApp Cloud API, PAID per message).
// GET                                          → { on: true } if this user may send
// POST { kind: "invite" | "link", id, lang }   → { sent: true } or { sent: false }
// Both with the sender's Firebase login token.
//
// The number, the names and the link are read from what is really stored, as the sender (firestore.rules decide),
// so a caller cannot send their own words or write to any number that is not in their khata.
// Every message costs the owner of the app money, so only the emails in WHATSAPP_SENDERS may send. Setup: README
import { claims, fields, firestoreAs, readToken } from "./_firestore.js";
import { isPhone, toWhatsAppNumber } from "../src/utils/phone.js";

const ID = /^[\w-]{32,128}$/;
const KIND = {
  invite: { collection: "shares", template: "khata_invite" }, // button: https://<app>/join/{{1}}
  link: { collection: "links", template: "khata_link" }, //      button: https://<app>/k/{{1}}
};

// WhatsApp refuses new lines and long gaps in the filled-in words
const word = (text, instead) => (text || "").replace(/\s+/g, " ").trim().slice(0, 60) || instead;

const maySend = ({ email, email_verified }) =>
  email_verified === true && (process.env.WHATSAPP_SENDERS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).includes((email || "").toLowerCase());

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
  res.setHeader("Cache-Control", "no-store");
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_LANG = "en" } = process.env;
  if (!process.env.VITE_FIREBASE_PROJECT_ID || !WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID) return res.status(200).json({ on: false, sent: false });

  const token = readToken(req);
  const firestore = firestoreAs(token);
  try {
    const user = claims(token);
    const profile = await firestore(`users/${encodeURIComponent(user.sub)}/settings/profile`);
    if (!profile.ok && profile.status !== 404) return res.status(403).json({ error: "Not allowed" }); // 404: nothing saved yet
    if (req.method === "GET") return res.status(200).json({ on: maySend(user) });
    if (!maySend(user)) return res.status(403).json({ error: "Not allowed" });

    const { kind, id, lang } = req.body || {};
    if (!Object.hasOwn(KIND, kind) || !ID.test(id)) return res.status(400).json({ error: "Bad request" });
    const { collection, template } = KIND[kind];
    const found = await firestore(`${collection}/${id}`);
    if (!found.ok) return res.status(403).json({ error: "Not allowed" });
    const item = fields(await found.json());
    if (item.owner !== user.sub || (kind === "invite" && item.state !== "open")) return res.status(403).json({ error: "Not allowed" });

    const customerId = kind === "invite" ? item.parties[user.sub] : item.customerId;
    const party = await firestore(`users/${user.sub}/customers/${encodeURIComponent(customerId)}`);
    if (!party.ok) return res.status(404).json({ error: "No customer" });
    const customer = fields(await party.json());
    if (!isPhone(customer.phone)) return res.status(400).json({ error: "No number" });

    const from = kind === "invite" ? item.names[user.sub] : item.businessName;
    const answer = await fetch(`${process.env.WHATSAPP_URL || "https://graph.facebook.com"}/v23.0/${WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${WHATSAPP_TOKEN}` },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: toWhatsAppNumber(customer.phone),
        type: "template",
        template: {
          name: template,
          language: { code: WHATSAPP_LANG },
          components: [
            { type: "body", parameters: [word(customer.name, "-"), word(from, "Expense Tracker")].map((text) => ({ type: "text", text })) },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: id + (kind === "link" ? "?l=" + (lang === "ur" ? "ur" : "en") : "") }] },
          ],
        },
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (answer.ok) return res.status(200).json({ sent: true });
    const { error } = await answer.json().catch(() => ({}));
    console.error("WhatsApp:", answer.status, error?.code, error?.message); // for the owner, in the Vercel logs
    return res.status(200).json({ sent: false });
  } catch (err) {
    console.error("whatsapp:", err.message);
    return res.status(500).json({ error: "Could not send" });
  }
}
