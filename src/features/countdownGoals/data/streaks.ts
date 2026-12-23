import { localDateKey, shiftDateKey } from "../domain/dates";
import { StreakGoal } from "../types/goal";

// Temporary in-memory store partitioned by ownerId. Streak goals are discarded when the app process ends.
// TEMP preview streaks for Plant Garden visual inspection (remove once reviewed).
// const TEMP_PREVIEW_STREAKS: StreakGoal[] = [
//   {
//     id: "temp-streak-1",
//     name: "Hydrate",
//     streak: 1,
//     lastCheckInDate: localDateKey(new Date()),
//     checkedInToday: true,
//     createdAt: "2026-12-23T08:00:00.000Z",
//     updatedAt: "2026-12-23T08:00:00.000Z",
//   },
//   {
//     id: "temp-streak-2",
//     name: "Read",
//     streak: 6,
//     lastCheckInDate: localDateKey(new Date()),
//     checkedInToday: true,
//     createdAt: "2026-12-17T08:00:00.000Z",
//     updatedAt: "2026-12-23T08:00:00.000Z",
//   },
//   {
//     id: "temp-streak-3",
//     name: "Walk",
//     streak: 22,
//     lastCheckInDate: localDateKey(new Date()),
//     checkedInToday: true,
//     createdAt: "2026-12-01T08:00:00.000Z",
//     updatedAt: "2026-12-23T08:00:00.000Z",
//   },
// ];
const TEMP_PREVIEW_STREAKS: StreakGoal[] = [
  {
    id: "temp-streak-1",
    name: "Hydrate",
    streak: 1,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-12-23T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-2",
    name: "Read",
    streak: 6,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-12-17T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-3",
    name: "Workout",
    streak: 12,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-12-11T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-4",
    name: "Meditate",
    streak: 25,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-11-29T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-5",
    name: "Code",
    streak: 50,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-11-04T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-6",
    name: "Journal",
    streak: 3,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-12-21T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },
  {
    id: "temp-streak-7",
    name: "Sleep Early",
    streak: 18,
    lastCheckInDate: localDateKey(new Date()),
    checkedInToday: true,
    createdAt: "2026-12-06T08:00:00.000Z",
    updatedAt: "2026-12-23T08:00:00.000Z",
  },{
  id: "temp-streak-8",
  name: "Exercise",
  streak: 100,
  lastCheckInDate: localDateKey(new Date()),
  checkedInToday: true,
  createdAt: "2026-09-15T08:00:00.000Z",
  updatedAt: "2026-12-23T08:00:00.000Z",
},
{
  id: "temp-streak-9",
  name: "Discipline",
  streak: 150,
  lastCheckInDate: localDateKey(new Date()),
  checkedInToday: true,
  createdAt: "2026-08-04T08:00:00.000Z",
  updatedAt: "2026-12-23T08:00:00.000Z",
},
];
const streaksByOwner = new Map<string, StreakGoal[]>([["guest", TEMP_PREVIEW_STREAKS]]);
let activeOwnerId = "guest";

function readBucket(ownerId = activeOwnerId): StreakGoal[] {
  return streaksByOwner.get(ownerId) ?? [];
}

function writeBucket(next: StreakGoal[], ownerId = activeOwnerId): void {
  streaksByOwner.set(ownerId, next);
}

export function setStreaksOwner(ownerId: string): void {
  activeOwnerId = ownerId || "guest";
}

export function getBestStreakCount(ownerId = activeOwnerId): number {
  return readBucket(ownerId).reduce((max, goal) => Math.max(max, goal.streak), 0);
}

export function getStreaksActivitySummary(ownerId = activeOwnerId) {
  const today = localDateKey(new Date());
  const items = readBucket(ownerId);
  const bestStreak = items.reduce((max, g) => Math.max(max, g.streak), 0);
  const checkedInToday = items.filter((g) => g.lastCheckInDate === today).length;
  const plants = items
    .slice()
    .sort((a, b) => b.streak - a.streak || a.createdAt.localeCompare(b.createdAt))
    .map((g) => ({
      id: g.id,
      name: g.name,
      streak: g.streak,
      checkedInToday: g.lastCheckInDate === today,
    }));
  const recent = items
    .slice()
    .sort((a, b) => b.streak - a.streak || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
    .map((g) => ({
      id: g.id,
      title: g.name,
      meta: `${g.streak} day${g.streak === 1 ? "" : "s"} · ${g.lastCheckInDate === today ? "Checked in today" : "Not checked in"}`,
    }));
  return {
    bestStreak,
    checkedInToday,
    total: items.length,
    remainingToday: Math.max(0, items.length - checkedInToday),
    plants,
    recent,
  };
}

export function hasGuestStreaks(): boolean {
  return readBucket("guest").length > 0;
}

export function migrateGuestStreaksToOwner(targetOwnerId: string): number {
  if (!targetOwnerId || targetOwnerId === "guest") return 0;
  const guestItems = readBucket("guest");
  if (guestItems.length === 0) return 0;
  const existing = readBucket(targetOwnerId);
  const existingIds = new Set(existing.map((item) => item.id));
  const copied = guestItems
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({ ...item, id: `migrated-${item.id}` }));
  if (copied.length > 0) {
    writeBucket([...existing, ...copied], targetOwnerId);
  }
  return copied.length;
}

function withTodayStatus(goal: StreakGoal, today = localDateKey(new Date())): StreakGoal {
  const checkedInToday = goal.lastCheckInDate === today;
  return { ...goal, checkedInToday };
}

export async function reconcileMissedStreaks(): Promise<void> {
  const today = localDateKey(new Date());
  const yesterday = shiftDateKey(today, -1);
  const nowIso = new Date().toISOString();
  writeBucket(
    readBucket().map((goal) => {
      if (goal.lastCheckInDate && goal.lastCheckInDate < yesterday && goal.streak > 0) {
        return { ...goal, streak: 0, checkedInToday: false, updatedAt: nowIso };
      }
      return goal;
    }),
  );
}

export async function listStreaks(): Promise<StreakGoal[]> {
  const today = localDateKey(new Date());
  return readBucket()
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
  writeBucket([
    ...readBucket(),
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: trimmedName,
      streak: 0,
      lastCheckInDate: null,
      checkedInToday: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]);
}

export async function updateStreak(id: string, name: string): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) {
    throw new Error("Goal names must contain 1–15 characters.");
  }
  const nowIso = new Date().toISOString();
  writeBucket(
    readBucket().map((goal) =>
      goal.id === id ? { ...goal, name: trimmedName, updatedAt: nowIso } : goal,
    ),
  );
}

/** Increments streak at most once per local calendar day. */
export async function checkInStreak(id: string): Promise<boolean> {
  const today = localDateKey(new Date());
  const nowIso = new Date().toISOString();
  let didIncrement = false;
  writeBucket(
    readBucket().map((goal) => {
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
    }),
  );
  return didIncrement;
}

export async function deleteStreak(id: string): Promise<void> {
  writeBucket(readBucket().filter((goal) => goal.id !== id));
}
