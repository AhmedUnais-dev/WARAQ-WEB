// src/streakData.js — streak/week computation shared by Dashboard and
// MobileAppShell. Extracted so those component files only export components.
import { dayStr } from "./firebase";

export function toShortDay(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()];
}

export function computeStreakData(quizDates, totalQuizzesThisMonth = 0) {
  if (!quizDates || quizDates.length === 0) {
    // Full 7-day week (all undone) so the week track always renders — a
    // bare [] collapsed the row to an empty strip.
    return {
      streak: 0,
      today: toShortDay(dayStr()),
      week: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({
        label,
        short: ["M", "T", "W", "T", "F", "S", "S"][i],
        done: false,
      })),
      bestStreak: 0,
      quizzesThisMonth: 0,
      nextBadgeDays: 7,
    };
  }

  const today = new Date();
  const todayStr = dayStr(today);
  const dayNames = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const todayName = dayNames[today.getDay()];

  // --- Week (Mon-Sun of current week) ---
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekDates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + i);
    weekDates.push(dayStr(d));
  }
  const weekLabels = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const weekShorts = ["M","T","W","T","F","S","S"];
  const dateSet = new Set(quizDates);
  const week = weekLabels.map((label, i) => ({
    label,
    short: weekShorts[i],
    done: dateSet.has(weekDates[i]),
  }));

  // --- Streak (consecutive days ending today or yesterday) ---
  const sorted = [...new Set(quizDates)].sort();
  let streak = 0;
  // Try counting from today backwards
  let checkDate = new Date(today);
  // If today has no quiz, start from yesterday
  if (!dateSet.has(todayStr)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }
  while (dateSet.has(dayStr(checkDate))) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // --- Best streak (longest historical run) ---
  let bestStreak = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    if (prev) {
      const prevDate = new Date(prev + "T12:00:00");
      const currDate = new Date(d + "T12:00:00");
      const diffDays = Math.round((currDate - prevDate) / 86400000);
      if (diffDays === 1) {
        run++;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prev = d;
  }

  // --- Quizzes this month (use firebase count — includes multiple quizzes per day) ---
  const quizzesThisMonth = totalQuizzesThisMonth;

  // --- Next badge days ---
  let nextBadgeDays = 30;
  if (streak < 7) nextBadgeDays = 7;
  else if (streak < 14) nextBadgeDays = 14;
  else nextBadgeDays = 30;

  return { streak, today: todayName, week, bestStreak, quizzesThisMonth, nextBadgeDays };
}
