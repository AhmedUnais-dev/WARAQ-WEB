// users/{uid}.lastActiveAt — the reminder job's coarse "active today" signal.
// Written at most once per hour per device (INTEGRATE rule), and again with a
// fresh stamp whenever a quiz is saved (see saveQuizResult in firebase.js).
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

const ACTIVE_KEY = "waraq:lastActiveAt";
const ACTIVE_WINDOW_MS = 60 * 60 * 1000;

export async function touchLastActive(uid) {
  if (!uid) return;
  try {
    const now = Date.now();
    const last = Number(localStorage.getItem(ACTIVE_KEY)) || 0;
    if (now - last < ACTIVE_WINDOW_MS) return;
    localStorage.setItem(ACTIVE_KEY, String(now));
    await updateDoc(doc(db, "users", uid), { lastActiveAt: now });
  } catch (err) {
    // Missing rule field / offline — never block the UI for this signal.
    console.warn("[WARAQ] touchLastActive skipped:", err?.code || err?.message || err);
  }
}
