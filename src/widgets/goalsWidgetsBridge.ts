import type { CountdownGoal, StreakGoal } from "../features/countdownGoals/types/goal";
import {
  syncIndividualGoalsNative,
  syncIndividualStreaksNative,
} from "./individualGoalWidgetsBridge";

export function syncCountdownGoalWidget(goals: CountdownGoal[]): void {
  syncIndividualGoalsNative(goals);
}

export function syncStreakGoalWidget(streaks: StreakGoal[]): void {
  syncIndividualStreaksNative(streaks);
}
