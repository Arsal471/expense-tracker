import { writeBatch } from "firebase/firestore";
import { db } from "../firebase";

// A batch can hold at most 500 writes, so big lists are split into chunks.
// All chunks are handed over at once: offline, a commit only finishes when the internet is back
export function inChunks(list, fn) {
  const commits = [];
  for (let i = 0; i < list.length; i += 400) {
    const batch = writeBatch(db);
    list.slice(i, i + 400).forEach((item) => fn(batch, item));
    commits.push(batch.commit());
  }
  return Promise.all(commits);
}
