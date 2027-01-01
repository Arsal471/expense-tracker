import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from "firebase/firestore";
import { db } from "../firebase";

const within = (work, ms) => Promise.race([work.then(() => true), new Promise((done) => setTimeout(() => done(false), ms))]);

// 🧹 Logs out and removes the copy of the khata that Firestore keeps on this phone.
// Entries written offline that are not on the server yet exist ONLY in that copy. Then it stays, and they are sent
// when the same user logs in again.
export async function clearLocalData(signOut) {
  const sent = await within(waitForPendingWrites(db), 4000).catch(() => false);
  await signOut();
  if (!sent) return;
  try {
    await within(terminate(db).then(() => clearIndexedDbPersistence(db)), 4000); // another open tab can hold it back
  } catch (err) {
    console.error("Clear:", err);
  }
  window.location.replace("/login"); // the database is closed now: start the app again
}
