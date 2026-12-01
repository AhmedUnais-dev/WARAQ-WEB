/**
 * Firestore access for the reminder job. This is the only file that knows field names.
 *
 *   users/{uid}      email, displayName, lastActiveAt (ms number), emailReminders (false = opted out),
 *                    lastReminder { kind, at }
 *   studyPlans/{uid} the object returned by toStoredPlan() in the planner
 *
 * lastActiveAt must be stored as a number of milliseconds so it can be range queried.
 * Update it whenever a student opens the app or finishes a quiz.
 */

export const FIELDS = {
  users: 'users',
  plans: 'studyPlans',
  email: 'email',
  name: 'name', // this repo's /users docs store `name`, not `displayName`
  lastActive: 'lastActiveAt',
  optIn: 'emailReminders',
  lastReminder: 'lastReminder',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 30; // students away for longer than this get nothing more
const isMs = (n) => typeof n === 'number' && Number.isFinite(n);

export function createStore(db) {
  return {
    /** Students who have been away for at least a day, but not for more than a month. */
    async listCandidates(now) {
      const snap = await db
        .collection(FIELDS.users)
        .where(FIELDS.lastActive, '<', now - DAY_MS)
        .where(FIELDS.lastActive, '>', now - WINDOW_DAYS * DAY_MS)
        .get();
      return snap.docs
        .map((doc) => {
          const d = doc.data();
          return {
            id: doc.id,
            email: typeof d[FIELDS.email] === 'string' ? d[FIELDS.email] : '',
            displayName: d[FIELDS.name] || '',
            lastActiveAt: d[FIELDS.lastActive],
            optedOut: d[FIELDS.optIn] === false,
            lastReminder: isMs(d[FIELDS.lastReminder]?.at) ? d[FIELDS.lastReminder] : null,
          };
        })
        .filter((u) => u.email && isMs(u.lastActiveAt));
    },

    async getPlan(uid) {
      const doc = await db.collection(FIELDS.plans).doc(uid).get();
      return doc.exists ? doc.data() : null;
    },

    async saveReminder(uid, reminder) {
      await db.collection(FIELDS.users).doc(uid).set({ [FIELDS.lastReminder]: reminder }, { merge: true });
    },

    async optOut(uid) {
      await db.collection(FIELDS.users).doc(uid).set({ [FIELDS.optIn]: false }, { merge: true });
    },
  };
}
