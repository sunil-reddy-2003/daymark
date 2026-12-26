import type { CommonTask } from "../features/commonTasks/types/commonTask";
import { syncCommonTasksNative } from "./individualGoalWidgetsBridge";

export function syncHomeNotesWidget(tasks: CommonTask[]): void {
  syncCommonTasksNative(tasks);
}
