// Account page: the Exam Coach reminder email switch (INTEGRATE step 5).
// Semantics match reminders/store.js — `emailReminders: false` means opted
// out; `true` or a missing field means the student gets reminder emails.
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

export async function setEmailReminders(uid, on) {
  if (!uid) throw new Error("Not signed in");
  await updateDoc(doc(db, "users", uid), { emailReminders: !!on });
}
