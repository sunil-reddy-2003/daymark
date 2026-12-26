import { NativeModules, Platform } from "react-native";
import type { CommonTask } from "../features/commonTasks/types/commonTask";
import type { CountdownGoal, StreakGoal } from "../features/countdownGoals/types/goal";
import type { Task } from "../features/dailyTasks/types/task";
import type { AppTheme } from "../theme/themes";

export interface PendingWidgetTaskAction {
  kind: "common" | "daily";
  type: "add" | "edit" | "complete" | "delete";
  id?: string;
  tempId?: string;
  title?: string;
  date?: string;
}

interface DailioWidgetStoreNative {
  setGoalsJson(json: string): void;
  setStreaksJson(json: string): void;
  setCommonTasksJson?(json: string): void;
  setDailyTasksJson?(json: string): void;
  setThemeJson?(json: string): void;
  consumePendingCheckIns(): Promise<string>;
  consumePendingTaskActions?(): Promise<string>;
}

function getNativeStore(): DailioWidgetStoreNative | null {
  if (Platform.OS !== "android") return null;
  const mod = NativeModules?.DailioWidgetStore as DailioWidgetStoreNative | undefined;
  return mod && typeof mod.setGoalsJson === "function" ? mod : null;
}

export function syncCommonTasksNative(tasks: CommonTask[]): void {
  const store = getNativeStore();
  if (!store || typeof store.setCommonTasksJson !== "function") return;
  const payload = tasks
    .filter((t) => !t.completed)
    .map((t) => ({ id: t.id, title: t.title }));
  try {
    store.setCommonTasksJson(JSON.stringify(payload));
  } catch {
    // Ignore native bridge errors on older builds.
  }
}

export function syncDailyTasksNative(tasks: Task[]): void {
  const store = getNativeStore();
  if (!store || typeof store.setDailyTasksJson !== "function") return;
  const payload = tasks
    .filter((t) => !t.completed)
    .map((t) => ({ id: t.id, title: t.title }));
  try {
    store.setDailyTasksJson(JSON.stringify(payload));
  } catch {
    // Ignore native bridge errors on older builds.
  }
}

export function syncIndividualGoalsNative(goals: CountdownGoal[]): void {
  const store = getNativeStore();
  if (!store) return;
  const payload = goals.map((g) => {
    const isPaused = g.status === "paused";
    const isCompleted = g.status === "completed";
    const value = isPaused ? (g.pausedRemainingDays ?? 0) : g.remainingDays;
    return {
      id: g.id,
      name: g.name,
      status: g.status,
      statusLabel: isPaused ? "PAUSED" : isCompleted ? "COMPLETED" : "ACTIVE",
      valueLabel: isCompleted ? "0" : String(value),
      unitLabel: isCompleted
        ? "Achieved!"
        : isPaused
          ? value === 1
            ? "Day left"
            : "Days left"
          : value === 1
            ? "Day to go"
            : "Days to go",
    };
  });
  try {
    store.setGoalsJson(JSON.stringify(payload));
  } catch {
    // Ignore native bridge errors on older builds.
  }
}

export function syncIndividualStreaksNative(streaks: StreakGoal[]): void {
  const store = getNativeStore();
  if (!store) return;
  const payload = streaks.map((s) => ({
    id: s.id,
    name: s.name,
    streak: s.streak,
    checkedInToday: s.checkedInToday,
    lastCheckInDate: s.lastCheckInDate ?? "",
    statusLabel: s.checkedInToday ? "CHECKED IN" : "CHECK IN",
  }));
  try {
    store.setStreaksJson(JSON.stringify(payload));
  } catch {
    // Ignore native bridge errors on older builds.
  }
}

export function syncWidgetThemeNative(theme: AppTheme): void {
  const store = getNativeStore();
  if (!store || typeof store.setThemeJson !== "function") return;
  try {
    store.setThemeJson(
      JSON.stringify({
        gradientTop: theme.gradientTop,
        gradientMid: theme.gradientMid,
        gradientBottom: theme.gradientBottom,
        muted: theme.muted,
        charcoal: theme.charcoal,
        ink: theme.ink,
      }),
    );
  } catch {
    // Ignore native bridge errors on older builds.
  }
}

export async function consumePendingWidgetStreakCheckIns(): Promise<string[]> {
  const store = getNativeStore();
  if (!store || typeof store.consumePendingCheckIns !== "function") return [];
  try {
    const raw = await store.consumePendingCheckIns();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

export async function consumePendingWidgetTaskActions(): Promise<PendingWidgetTaskAction[]> {
  const store = getNativeStore();
  if (!store || typeof store.consumePendingTaskActions !== "function") return [];
  try {
    const raw = await store.consumePendingTaskActions();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PendingWidgetTaskAction[]) : [];
  } catch {
    return [];
  }
}
