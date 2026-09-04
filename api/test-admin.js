// Quick diagnostic: test if Admin SDK + service account works.
// GET /api/test-admin → returns { ok: true/false, error?: string }
import { getAdmin } from "./save-quiz.js";
import { getFirestore } from "firebase-admin/firestore";

export default async function handler(req, res) {
  try {
    // 1. Check if admin SDK initializes
    const admin = getAdmin();
    if (!admin) {
      return res.status(200).json({
        ok: false,
        step: "init",
        error: "FIREBASE_SERVICE_ACCOUNT env var is missing or invalid",
      });
    }

    // 2. Check if we can read a doc
    const db = getFirestore(admin);
    const testDoc = await db.doc("users/test-probe").get();

    return res.status(200).json({
      ok: true,
      step: "firestore-read",
      docExists: testDoc.exists,
      projectId: admin.options?.projectId || "unknown",
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      step: err?.code || "unknown",
      error: err?.message || String(err),
    });
  }
}
