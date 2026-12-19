import { daysBetween, localDateKey, remainingDays } from "../domain/dates";
import { CountdownGoal } from "../types/goal";

// Temporary in-memory store. Goals and pause history are discarded when the app process ends.
let goals: CountdownGoal[] = [];
interface PausePeriod { id: string; goalId: string; startedAt: string; endedAt: string | null; }
let pausePeriods: PausePeriod[] = [];

function withRemainingDays(goal: CountdownGoal, today = localDateKey(new Date())): CountdownGoal {
  return { ...goal, remainingDays: goal.status === "paused" ? goal.pausedRemainingDays ?? 0 : remainingDays(goal.endDate, today) };
}

export async function listGoals(): Promise<CountdownGoal[]> {
  const today = localDateKey(new Date());
  return goals.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((goal) => withRemainingDays(goal, today));
}

export async function createGoal(name: string, durationDays: number): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) throw new Error("Goal names must contain 1–15 characters.");
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 36500) throw new Error("Choose a duration of at least one day.");
  const now = new Date();
  const end = new Date(now);
  end.setDate(end.getDate() + durationDays);
  const nowIso = now.toISOString();
  goals = [...goals, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, name: trimmedName, startDate: localDateKey(now), endDate: localDateKey(end), status: "active", pausedRemainingDays: null, pausedSince: null, remainingDays: durationDays, createdAt: nowIso, updatedAt: nowIso }];
}

export async function updateGoal(id: string, name: string): Promise<void> {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 15) throw new Error("Goal names must contain 1–15 characters.");
  const now = new Date().toISOString();
  goals = goals.map((goal) => goal.id === id ? { ...goal, name: trimmedName, updatedAt: now } : goal);
}

export async function pauseGoal(goal: CountdownGoal): Promise<void> {
  if (goal.status !== "active") return;
  const now = new Date();
  const nowIso = now.toISOString();
  const remaining = remainingDays(goal.endDate, localDateKey(now));
  goals = goals.map((item) => item.id === goal.id ? { ...item, status: "paused", pausedRemainingDays: remaining, pausedSince: nowIso, remainingDays: remaining, updatedAt: nowIso } : item);
  pausePeriods = [...pausePeriods, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, goalId: goal.id, startedAt: nowIso, endedAt: null }];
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
  goals = goals.map((item) => item.id === goal.id ? { ...item, endDate, status, pausedRemainingDays: null, pausedSince: null, remainingDays: status === "completed" ? 0 : remainingDays(endDate, today), updatedAt: nowIso } : item);
  pausePeriods = pausePeriods.map((period) => period.goalId === goal.id && period.endedAt === null ? { ...period, endedAt: nowIso } : period);
}

export async function deleteGoal(id: string): Promise<void> {
  goals = goals.filter((goal) => goal.id !== id);
  pausePeriods = pausePeriods.filter((period) => period.goalId !== id);
}

export async function completeElapsedGoals(): Promise<void> {
  const today = localDateKey(new Date());
  const now = new Date().toISOString();
  goals = goals.map((goal) => goal.status === "active" && goal.endDate < today ? { ...goal, status: "completed", remainingDays: 0, updatedAt: now } : goal);
}
