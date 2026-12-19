import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { CommonTask } from "../features/commonTasks/types/commonTask";
import type { HomeNotesWidgetProps } from "./HomeNotesWidget";

interface WidgetUpdater {
  updateSnapshot: (props: HomeNotesWidgetProps) => void;
}

let cachedWidget: WidgetUpdater | null | undefined;

function getHomeNotesWidget(): WidgetUpdater | null {
  if (cachedWidget !== undefined) {
    return cachedWidget;
  }
  if (Platform.OS !== "android" || !requireOptionalNativeModule("ExpoWidgets")) {
    cachedWidget = null;
    return null;
  }
  try {
    // Only load the widget module when the native ExpoWidgets module is present
    // (development builds). Expo Go does not bundle ExpoWidgets.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require("./HomeNotesWidget") as { default?: WidgetUpdater };
    cachedWidget = loaded.default ?? null;
  } catch {
    cachedWidget = null;
  }
  return cachedWidget;
}

export function syncHomeNotesWidget(tasks: CommonTask[]): void {
  const widget = getHomeNotesWidget();
  if (!widget) {
    return;
  }
  const incompleteNotes = tasks
    .filter((task) => !task.completed)
    .map((task) => ({ id: task.id, title: task.title }));

  try {
    widget.updateSnapshot({
      notes: incompleteNotes,
      totalCount: tasks.length,
    });
  } catch {
    // Ignore native widget errors if the host build cannot update the widget.
  }
}
