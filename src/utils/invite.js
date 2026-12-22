// 🎟️ Someone opened /join/<sid> without being logged in: remember it until they are
// (also when they first make an account and verify their email in another tab).
const KEY = "pending_invite";

export function rememberInvite(path) {
  if (path.startsWith("/join/")) localStorage.setItem(KEY, path);
}
export const pendingInvite = () => localStorage.getItem(KEY);
export const forgetInvite = () => localStorage.removeItem(KEY);
