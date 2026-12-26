import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export interface WidgetActionEvent {
  source: string;
  target: string;
}

export function subscribeWidgetInteractions(
  handler: (event: WidgetActionEvent) => void,
): () => void {
  if (Platform.OS !== "android" || !requireOptionalNativeModule("ExpoWidgets")) {
    return () => undefined;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-widgets") as {
      addUserInteractionListener?: (
        listener: (event: WidgetActionEvent) => void,
      ) => { remove: () => void };
    };
    if (typeof mod?.addUserInteractionListener === "function") {
      const sub = mod.addUserInteractionListener(handler);
      return () => sub.remove();
    }
  } catch {
    // Ignore when ExpoWidgets is unavailable.
  }
  return () => undefined;
}
