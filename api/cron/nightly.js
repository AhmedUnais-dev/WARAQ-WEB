// Vercel Cron — the nightly Exam Coach pass (2 AM PKT = 21:00 UTC).
// Reads each saved plan's new quiz results, applies the two Agent-log rules
// (under 50% moves a chapter earlier, over 80% moves it to the skim list),
// saves the plan back and writes the event rows the Agent log tab shows.
//
// Protected by CRON_SECRET (Vercel sends it as `Authorization: Bearer ...`),
// compared in constant time. Admin SDK only — no client can reach this.

import { timingSafeEqual } from "node:crypto";
import { getDb } from "../../reminders/firebase.js";
import { applyNightlyRules, resultsFromHistory, mergeEvents } from "../nightly-rules.js";

const safeEqual = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const config = { runtime: "nodejs", region: "auto", maxDuration: 60 };

const MAX_STUDENTS = 100;
const MAX_HISTORY = 50; // newest quizHistory rows examined per student

/** Vercel Cron calls this once a night. */
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const given = String(req.headers.authorization ?? "");
  if (!secret || !safeEqual(given, `Bearer ${secret}`)) return res.status(401).json({ error: "unauthorized" });

  try {
    const db = getDb();
    const now = Date.now();

    // lastNightlyAt ascending => every student eventually gets a turn; a
    // fresh plan (field missing) sorts first. Capped at 100 per run.
    const snap = await db.collection("studyPlans").orderBy("lastNightlyAt").limit(MAX_STUDENTS).get();

    let updated = 0;
    let skipped = 0;
    for (const doc of snap.docs) {
      const plan = doc.data() || {};
      const stamp = (patch) => doc.ref.set({ lastNightlyAt: now, ...patch }, { merge: true });

      if (!Array.isArray(plan.study) || plan.study.length === 0 || plan.overnight === false) {
        skipped++;
        await stamp({}); // still stamp, so the queue rotates
        continue;
      }

      const since = Number(plan.lastNightlyAt) || Number(plan.createdAt) || 0;
      let results = [];
      try {
        const history = await db
          .collection("users")
          .doc(doc.id)
          .collection("quizHistory")
          .orderBy("createdAt", "desc")
          .limit(MAX_HISTORY)
          .get();
        results = resultsFromHistory(history.docs, since);
      } catch (err) {
        console.error(`[WARAQ] nightly: quizHistory read failed for ${doc.id}:`, err?.code || err?.message || err);
        skipped++;
        continue;
      }

      if (results.length === 0) {
        skipped++; // no new quiz data — nothing to decide
        await stamp({});
        continue;
      }

      const out = applyNightlyRules({ study: plan.study, skim: Array.isArray(plan.skim) ? plan.skim : [], results, now });
      if (out.changed) {
        await stamp({
          study: out.study,
          skim: out.skim,
          events: mergeEvents(plan.events, out.events),
        });
        updated++;
      } else {
        await stamp({});
      }
    }

    return res.status(200).json({ ok: true, scanned: snap.size, updated, skipped, at: now });
  } catch (err) {
    // Generic message only — no stack traces, no field data, no keys.
    console.error("[WARAQ] nightly job failed:", err?.message || err);
    return res.status(500).json({ error: "nightly job failed" });
  }
}
