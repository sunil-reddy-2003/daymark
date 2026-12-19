import { localDateKey, shiftDateKey } from "../domain/dates";
import { StreakGoal } from "../types/goal";

// Temporary in-memory store. Streak goals are discarded when the app process ends.
let streaks: StreakGoal[] = [];

function withTodayStatus(goal: StreakGoal, today = localDateKey(new Date())): StreakGoal {
  const checkedInToday = goal.lastCheckInDate === today;
  return { ...goal, checkedInToday };
}

export async function reconcileMissedStreaks(): Promise<void> {
  const today = localDateKey(new Date());
  const yesterday = shiftDateKey(today, -1);
  const nowIso = new Date().toISOString();
  streaks = streaks.map((goal) => {
    if (goal.lastCheckInDate && goal.lastCheckInDate < yesterday && goal.streak > 0) {
      return { ...goal, streak: 0, checkedInToday: false, updatedAt: nowIso };
    }
    return goal;
  });
}

export async function listStreaks(): Promise<StreakGoal[]> {
  const today = localDateKey(new Date());
  return streaks
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((goal) => withTodayStatus(goal, today));
}

export async function createStreak(name: string): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) {
    throw new Error("Goal names must contain 1–15 characters.");
  }
  const nowIso = new Date().toISOString();
  streaks = [
    ...streaks,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: trimmedName,
      streak: 0,
      lastCheckInDate: null,
      checkedInToday: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export async function updateStreak(id: string, name: string): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) {
    throw new Error("Goal names must contain 1–15 characters.");
  }
  const nowIso = new Date().toISOString();
  streaks = streaks.map((goal) =>
    goal.id === id ? { ...goal, name: trimmedName, updatedAt: nowIso } : goal,
  );
}

/** Increments streak at most once per local calendar day. */
export async function checkInStreak(id: string): Promise<boolean> {
  const today = localDateKey(new Date());
  const nowIso = new Date().toISOString();
  let didIncrement = false;
  streaks = streaks.map((goal) => {
    if (goal.id !== id) return goal;
    if (goal.lastCheckInDate === today) return goal;
    didIncrement = true;
    return {
      ...goal,
      streak: goal.streak + 1,
      lastCheckInDate: today,
      checkedInToday: true,
      updatedAt: nowIso,
    };
  });
  return didIncrement;
}

export async function deleteStreak(id: string): Promise<void> {
  streaks = streaks.filter((goal) => goal.id !== id);
}
