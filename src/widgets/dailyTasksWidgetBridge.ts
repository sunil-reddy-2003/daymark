import type { Task } from "../features/dailyTasks/types/task";
import { syncDailyTasksNative } from "./individualGoalWidgetsBridge";

export function syncDailyTasksWidget(tasks: Task[]): void {
  syncDailyTasksNative(tasks);
}
