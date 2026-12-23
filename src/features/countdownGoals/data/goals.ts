import { daysBetween, localDateKey, remainingDays } from "../domain/dates";
import { CountdownGoal } from "../types/goal";

// Temporary in-memory store partitioned by ownerId. Goals and pause history are discarded when the app process ends.
interface PausePeriod { id: string; goalId: string; startedAt: string; endedAt: string | null; }
// TEMP preview goals for Mountain summit visual inspection (remove once reviewed).
const TEMP_PREVIEW_GOALS: CountdownGoal[] = [
  {
    id: "temp-achieved-1",
    name: "Java 100d",
    startDate: "2026-09-01",
    endDate: "2026-12-10",
    status: "completed",
    pausedRemainingDays: null,
    pausedSince: null,
    remainingDays: 0,
    createdAt: "2026-09-01T08:00:00.000Z",
    updatedAt: "2026-12-10T18:00:00.000Z",
  },
  {
    id: "temp-achieved-2",
    name: "Read 30d",
    startDate: "2026-11-19",
    endDate: "2026-12-19",
    status: "completed",
    pausedRemainingDays: null,
    pausedSince: null,
    remainingDays: 0,
    createdAt: "2026-11-19T08:00:00.000Z",
    updatedAt: "2026-12-19T18:00:00.000Z",
  },
];

const goalsByOwner = new Map<string, CountdownGoal[]>([["guest", TEMP_PREVIEW_GOALS]]);
const pausesByOwner = new Map<string, PausePeriod[]>();
let activeOwnerId = "guest";

function readGoals(ownerId = activeOwnerId): CountdownGoal[] {
  return goalsByOwner.get(ownerId) ?? [];
}

function writeGoals(next: CountdownGoal[], ownerId = activeOwnerId): void {
  goalsByOwner.set(ownerId, next);
}

function readPauses(ownerId = activeOwnerId): PausePeriod[] {
  return pausesByOwner.get(ownerId) ?? [];
}

function writePauses(next: PausePeriod[], ownerId = activeOwnerId): void {
  pausesByOwner.set(ownerId, next);
}

export function setGoalsOwner(ownerId: string): void {
  activeOwnerId = ownerId || "guest";
}

export function getCompletedGoalsCount(ownerId = activeOwnerId): number {
  return readGoals(ownerId).filter((goal) => goal.status === "completed").length;
}

export function getGoalsActivitySummary(ownerId = activeOwnerId) {
  const items = readGoals(ownerId);
  const active = items.filter((g) => g.status === "active").length;
  const paused = items.filter((g) => g.status === "paused").length;
  const completedItems = items.filter((g) => g.status === "completed");
  const achievedGoals = completedItems
    .slice()
    .sort((a, b) => a.endDate.localeCompare(b.endDate))
    .map((g) => ({
      id: g.id,
      name: g.name,
      durationDays: Math.max(1, daysBetween(g.startDate, g.endDate)),
      completedDate: g.endDate,
    }));
  const recent = items
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
    .map((g) => ({
      id: g.id,
      title: g.name,
      meta:
        g.status === "completed"
          ? "Achieved"
          : g.status === "paused"
            ? `Paused · ${g.pausedRemainingDays ?? 0}d left`
            : `Active · ${remainingDays(g.endDate, localDateKey(new Date()))}d left`,
    }));
  return { active, paused, completed: completedItems.length, total: items.length, achievedGoals, recent };
}

export function hasGuestGoals(): boolean {
  return readGoals("guest").length > 0;
}

export function migrateGuestGoalsToOwner(targetOwnerId: string): number {
  if (!targetOwnerId || targetOwnerId === "guest") return 0;
  const guestItems = readGoals("guest");
  if (guestItems.length === 0) return 0;
  const existing = readGoals(targetOwnerId);
  const existingIds = new Set(existing.map((item) => item.id));
  const copied = guestItems
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({ ...item, id: `migrated-${item.id}` }));
  if (copied.length > 0) {
    writeGoals([...existing, ...copied], targetOwnerId);
  }
  return copied.length;
}

function withRemainingDays(goal: CountdownGoal, today = localDateKey(new Date())): CountdownGoal {
  return { ...goal, remainingDays: goal.status === "paused" ? goal.pausedRemainingDays ?? 0 : remainingDays(goal.endDate, today) };
}

export async function listGoals(): Promise<CountdownGoal[]> {
  const today = localDateKey(new Date());
  return readGoals().slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((goal) => withRemainingDays(goal, today));
}

export async function createGoal(name: string, durationDays: number): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) throw new Error("Goal names must contain 1–15 characters.");
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 36500) throw new Error("Choose a duration of at least one day.");
  const now = new Date();
  const end = new Date(now);
  end.setDate(end.getDate() + durationDays);
  const nowIso = now.toISOString();
  writeGoals([...readGoals(), { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, name: trimmedName, startDate: localDateKey(now), endDate: localDateKey(end), status: "active", pausedRemainingDays: null, pausedSince: null, remainingDays: durationDays, createdAt: nowIso, updatedAt: nowIso }]);
}

export async function updateGoal(id: string, name: string): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) throw new Error("Goal names must contain 1–15 characters.");
  const now = new Date().toISOString();
  writeGoals(readGoals().map((goal) => goal.id === id ? { ...goal, name: trimmedName, updatedAt: now } : goal));
}

export async function pauseGoal(goal: CountdownGoal): Promise<void> {
  if (goal.status !== "active") return;
  const now = new Date();
  const nowIso = now.toISOString();
  const remaining = remainingDays(goal.endDate, localDateKey(now));
  writeGoals(readGoals().map((item) => item.id === goal.id ? { ...item, status: "paused", pausedRemainingDays: remaining, pausedSince: nowIso, remainingDays: remaining, updatedAt: nowIso } : item));
  writePauses([...readPauses(), { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, goalId: goal.id, startedAt: nowIso, endedAt: null }]);
}

export async function resumeGoal(goal: CountdownGoal): Promise<void> {
  if (goal.status !== "paused" || !goal.pausedSince) return;
  const now = new Date();
  const today = localDateKey(now);
  const nowIso = now.toISOString();
  const pausedDays = Math.max(0, daysBetween(localDateKey(new Date(goal.pausedSince)), today));
  const shiftedEnd = new Date(`${goal.endDate}T12:00:00`);
  shiftedEnd.setDate(shiftedEnd.getDate() + pausedDays);
  const endDate = localDateKey(shiftedEnd);
  const status = goal.pausedRemainingDays === 0 ? "completed" : "active";
  writeGoals(readGoals().map((item) => item.id === goal.id ? { ...item, endDate, status, pausedRemainingDays: null, pausedSince: null, remainingDays: status === "completed" ? 0 : remainingDays(endDate, today), updatedAt: nowIso } : item));
  writePauses(readPauses().map((period) => period.goalId === goal.id && period.endedAt === null ? { ...period, endedAt: nowIso } : period));
}

export async function deleteGoal(id: string): Promise<void> {
  writeGoals(readGoals().filter((goal) => goal.id !== id));
  writePauses(readPauses().filter((period) => period.goalId !== id));
}

export async function completeElapsedGoals(): Promise<void> {
  const today = localDateKey(new Date());
  const now = new Date().toISOString();
  writeGoals(readGoals().map((goal) => goal.status === "active" && goal.endDate < today ? { ...goal, status: "completed", remainingDays: 0, updatedAt: now } : goal));
}
