// 📲 Vercel function: tells the other person of a shared khata about the last change of one entry (web push).
// POST { shareId, entryId } with the sender's Firebase login token.
//
// It reads Firestore AS the sender, so firestore.rules decide what it may see, and it needs no admin key.
// The text is made from what is really stored: a caller cannot send their own words.
// Needs two environment variables in Vercel: VITE_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (see README).
import { sendNotification } from "web-push";
import { claims, fields, firestoreAs, readToken } from "./_firestore.js";
import { pushText } from "./_text.js";

const ID = /^[\w-]{1,128}$/;
const DAY = 24 * 60 * 60 * 1000;

// Only the real push services: the address comes from the other person's phone, so it is not trusted
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function isPushAddress(endpoint) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const project = process.env.VITE_FIREBASE_PROJECT_ID;
  const publicKey = process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!project || !publicKey || !privateKey) return res.status(200).json({ sent: 0, reason: "not set up" });

  const token = readToken(req);
  const { shareId, entryId } = req.body || {};
  if (!token || !ID.test(shareId) || !ID.test(entryId)) return res.status(400).json({ error: "Bad request" });

  const read = firestoreAs(token);
  const firestore = (path, options) => read(`shares/${shareId}${path}`, options);

  try {
    const answers = await Promise.all([firestore(""), firestore(`/entries/${entryId}`), firestore("/devices?pageSize=50")]);
    if (answers.some((a) => !a.ok)) return res.status(403).json({ error: "Not allowed" });
    const [shareDoc, entryDoc, deviceList] = await Promise.all(answers.map((a) => a.json()));

    // Firestore accepted the token, so what it says about the user is true
    const uid = claims(token).sub;
    const share = fields(shareDoc);
    const entry = fields(entryDoc);
    const last = entry.history.at(-1);
    if (share.state !== "live" || !share.members.includes(uid) || last.by !== uid || Date.now() - last.at > DAY) {
      return res.status(403).json({ error: "Not allowed" });
    }

    const other = share.members.find((m) => m !== uid);
    const amount = [...entry.history].reverse().find((h) => h.values)?.values.amount || 0;
    const devices = (deviceList.documents || [])
      .map((d) => ({ ...fields(d), path: "/devices/" + d.name.split("/").pop() }))
      .filter((d) => d.uid === other);

    const results = await Promise.all(
      devices.map(async (device) => {
        try {
          const subscription = JSON.parse(device.subscription);
          const body = pushText(device.lang, last.action, share.names[uid] || "", amount);
          if (!body || !isPushAddress(subscription.endpoint)) return false;
          const message = { title: "Expense Tracker", body, url: `/khata/${share.parties[other]}?show=${entryId}`, tag: "khata-" + entryId };
          await sendNotification(subscription, JSON.stringify(message), {
            vapidDetails: { subject: `https://${req.headers.host}`, publicKey, privateKey },
            TTL: DAY / 1000,
            timeout: 8000,
          });
          return true;
        } catch (err) {
          // 404 / 410: that phone turned notifications off
          if (err.statusCode === 404 || err.statusCode === 410) await firestore(device.path, { method: "DELETE" }).catch(() => {});
          else console.error("Push failed:", err.statusCode || err.message);
          return false;
        }
      }),
    );
    return res.status(200).json({ sent: results.filter(Boolean).length });
  } catch (err) {
    console.error("notify:", err.message);
    return res.status(500).json({ error: "Could not send" });
  }
}
