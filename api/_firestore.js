// Reading Firestore AS the user whose login token came with the request: firestore.rules decide what it may see
const DOCS = () => `${process.env.FIRESTORE_URL || "https://firestore.googleapis.com"}/v1/projects/${process.env.VITE_FIREBASE_PROJECT_ID}/databases/(default)/documents/`;

export const readToken = (req) => (req.headers.authorization || "").replace(/^Bearer\s*/, "");

// What the token says about the user. Only true after Firestore has accepted the same token
export const claims = (token) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());

export const firestoreAs = (token) => (path, options) =>
  fetch(DOCS() + path, { ...options, headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });

// Firestore's REST format → plain values
function plain(v) {
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(plain);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("nullValue" in v) return null;
  return Object.values(v)[0];
}
export const fields = (doc) => plain({ mapValue: { fields: doc.fields } });
