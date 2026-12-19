import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { CountdownGoal, StreakGoal } from "../types/goal";

interface NotificationsApi {
  getPermissionsAsync: () => Promise<{ granted: boolean; status: string }>;
  requestPermissionsAsync: () => Promise<{ granted: boolean; status: string }>;
  scheduleNotificationAsync: (request: {
    identifier?: string;
    content: { title: string; body: string; sound?: boolean };
    trigger:
      | null
      | {
          type: "timeInterval";
          seconds: number;
          repeats?: boolean;
        }
      | {
          type: "date";
          date: Date;
        };
  }) => Promise<string>;
  cancelScheduledNotificationAsync: (identifier: string) => Promise<void>;
}

let cachedApi: NotificationsApi | null | undefined;

function getNotifications(): NotificationsApi | null {
  if (cachedApi !== undefined) {
    return cachedApi;
  }
  if (Platform.OS === "web" || !requireOptionalNativeModule("ExpoNotifications")) {
    cachedApi = null;
    return null;
  }
  try {
    // Lazy-load so Expo Go without native notification permissions/runtime never crashes.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedApi = require("expo-notifications") as NotificationsApi;
  } catch {
    cachedApi = null;
  }
  return cachedApi;
}

async function ensurePermission(api: NotificationsApi): Promise<boolean> {
  try {
    const existing = await api.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await api.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function schedulePauseReminder(goal: CountdownGoal): Promise<void> {
  const api = getNotifications();
  if (!api || !(await ensurePermission(api))) return;
  try {
    const identifier = `goal-pause-${goal.id}`;
    await api.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
    // Remind after 2 days of continuous pause.
    const twoDaysLater = new Date(Date.now() + 2 * 86_400_000);
    await api.scheduleNotificationAsync({
      identifier,
      content: {
        title: `Missing "${goal.name}"?`,
        body: "You've taken a 2-day break. Ready to pick up where you left off?",
        sound: true,
      },
      trigger: { type: "date", date: twoDaysLater },
    });
  } catch {
    // Ignore scheduling errors on unsupported hosts.
  }
}

export async function cancelPauseReminder(goalId: string): Promise<void> {
  const api = getNotifications();
  if (!api) return;
  try {
    await api.cancelScheduledNotificationAsync(`goal-pause-${goalId}`);
  } catch {
    // Ignore if not scheduled.
  }
}

export async function notifyGoalAchieved(goal: CountdownGoal): Promise<void> {
  const api = getNotifications();
  if (!api || !(await ensurePermission(api))) return;
  try {
    await api.scheduleNotificationAsync({
      identifier: `goal-achieved-${goal.id}`,
      content: {
        title: `You did it! 🎉`,
        body: `Congratulations on completing "${goal.name}"!`,
        sound: true,
      },
      trigger: null,
    });
  } catch {
    // Ignore on unsupported hosts.
  }
}

/** Schedules a reminder 9 hours before midnight (15:00 local) if unchecked. */
export async function syncStreakReminder(goal: StreakGoal): Promise<void> {
  const api = getNotifications();
  if (!api) return;
  const identifier = `streak-reminder-${goal.id}`;
  try {
    await api.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
    if (goal.checkedInToday) return;
    if (!(await ensurePermission(api))) return;

    const now = new Date();
    const target = new Date(now);
    target.setHours(15, 0, 0, 0); // 9 hours before midnight (within 8–10 hrs window)
    if (target.getTime() <= now.getTime()) {
      // Already inside the late-day window and not checked in: nudge soon once.
      target.setTime(now.getTime() + 60_000);
    }

    await api.scheduleNotificationAsync({
      identifier,
      content: {
        title: `😢 You forgot "${goal.name}"`,
        body: "Tap to check in before the day ends so your streak doesn't reset to 0!",
        sound: true,
      },
      trigger: { type: "date", date: target },
    });
  } catch {
    // Ignore on unsupported hosts.
  }
}

export async function cancelStreakReminder(goalId: string): Promise<void> {
  const api = getNotifications();
  if (!api) return;
  try {
    await api.cancelScheduledNotificationAsync(`streak-reminder-${goalId}`);
  } catch {
    // Ignore if not scheduled.
  }
}
