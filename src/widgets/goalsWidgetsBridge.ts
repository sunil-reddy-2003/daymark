import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { CountdownGoal, StreakGoal } from "../features/countdownGoals/types/goal";
import { daysBetween, isLateInDay, localDateKey } from "../features/countdownGoals/domain/dates";
import type { CountdownWidgetProps, StreakWidgetProps } from "./GoalsWidgets";

interface GoalsWidgetsModule {
  CountdownGoalWidget?: { updateSnapshot: (props: CountdownWidgetProps) => void };
  StreakGoalWidget?: { updateSnapshot: (props: StreakWidgetProps) => void };
}

let cachedModule: GoalsWidgetsModule | null | undefined;

function getGoalsWidgets(): GoalsWidgetsModule | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }
  if (Platform.OS !== "android" || !requireOptionalNativeModule("ExpoWidgets")) {
    cachedModule = null;
    return null;
  }
  try {
    // Only load when the native ExpoWidgets module is present (dev builds).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require("./GoalsWidgets") as GoalsWidgetsModule;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

export function syncCountdownGoalWidget(goals: CountdownGoal[]): void {
  const widget = getGoalsWidgets()?.CountdownGoalWidget;
  if (!widget) return;
  const featured = goals.find((g) => g.status === "active") ?? goals[0];
  try {
    if (!featured) {
      widget.updateSnapshot({
        name: "No goal yet",
        valueLabel: "—",
        subLabel: "Add a countdown in Daymark",
      });
      return;
    }
    if (featured.status === "paused") {
      const pausedDays = featured.pausedSince
        ? daysBetween(localDateKey(new Date(featured.pausedSince)), localDateKey(new Date()))
        : 0;
      widget.updateSnapshot({
        name: featured.name,
        valueLabel: `${featured.pausedRemainingDays ?? 0}d`,
        subLabel: `Paused for ${pausedDays} ${pausedDays === 1 ? "day" : "days"}`,
      });
      return;
    }
    if (featured.status === "completed") {
      widget.updateSnapshot({
        name: featured.name,
        valueLabel: "Done!",
        subLabel: "Challenge achieved 🎉",
      });
      return;
    }
    widget.updateSnapshot({
      name: featured.name,
      valueLabel: featured.remainingDays === 0 ? "Today" : `${featured.remainingDays}d`,
      subLabel:
        featured.remainingDays === 0
          ? "Due today"
          : `${featured.remainingDays} ${featured.remainingDays === 1 ? "day" : "days"} to go`,
    });
  } catch {
    // Ignore native widget errors if host cannot update.
  }
}

export function syncStreakGoalWidget(streaks: StreakGoal[]): void {
  const widget = getGoalsWidgets()?.StreakGoalWidget;
  if (!widget) return;
  const featured = streaks[0];
  try {
    if (!featured) {
      widget.updateSnapshot({
        name: "No streak yet",
        streak: 0,
        subLabel: "Add a streak in Daymark",
      });
      return;
    }
    const lateUnchecked = !featured.checkedInToday && isLateInDay();
    widget.updateSnapshot({
      name: featured.name,
      streak: featured.streak,
      subLabel: featured.checkedInToday
        ? "Checked in today ✓"
        : lateUnchecked
          ? "😢 Don't forget today!"
          : `${featured.streak === 1 ? "day" : "days"} streak`,
    });
  } catch {
    // Ignore native widget errors if host cannot update.
  }
}
