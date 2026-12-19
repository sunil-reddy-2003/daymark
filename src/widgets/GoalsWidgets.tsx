import { Column, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  clip,
  fillMaxSize,
  openURL,
  padding,
  paddingAll,
  Shapes,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

export interface CountdownWidgetProps {
  name: string;
  valueLabel: string;
  subLabel: string;
}

export interface StreakWidgetProps {
  name: string;
  streak: number;
  subLabel: string;
}

export const COUNTDOWN_WIDGET_NAME = "CountdownGoalWidget";
export const STREAK_WIDGET_NAME = "StreakGoalWidget";
export const GOALS_OPEN_URL = "daymark://goals";

const DEFAULT_COUNTDOWN: CountdownWidgetProps = {
  name: "No goal yet",
  valueLabel: "—",
  subLabel: "Add a countdown in Daymark",
};

const DEFAULT_STREAK: StreakWidgetProps = {
  name: "No streak yet",
  streak: 0,
  subLabel: "Add a streak in Daymark",
};

function CountdownGoalWidgetLayout(props: CountdownWidgetProps) {
  "widget";

  return (
    <Column
      verticalArrangement="center"
      horizontalAlignment="start"
      modifiers={[
        fillMaxSize(),
        clip(Shapes.RoundedCorner(24)),
        background("#203D43"),
        paddingAll(16),
        openURL(GOALS_OPEN_URL),
      ]}
    >
      <Text
        color="#CBD6D8"
        maxLines={1}
        overflow="ellipsis"
        style={{ fontSize: 13, fontWeight: "600" }}
      >
        {props.name}
      </Text>
      <Text
        color="#CDFF9B"
        modifiers={[padding(0, 6, 0, 2)]}
        style={{ fontSize: 32, fontWeight: "800" }}
      >
        {props.valueLabel}
      </Text>
      <Text
        color="#E4EAE5"
        maxLines={1}
        overflow="ellipsis"
        style={{ fontSize: 12, fontWeight: "500" }}
      >
        {props.subLabel}
      </Text>
    </Column>
  );
}

function StreakGoalWidgetLayout(props: StreakWidgetProps) {
  "widget";

  return (
    <Column
      verticalArrangement="center"
      horizontalAlignment="start"
      modifiers={[
        fillMaxSize(),
        clip(Shapes.RoundedCorner(24)),
        background("#203D43"),
        paddingAll(16),
        openURL(GOALS_OPEN_URL),
      ]}
    >
      <Text
        color="#CBD6D8"
        maxLines={1}
        overflow="ellipsis"
        style={{ fontSize: 13, fontWeight: "600" }}
      >
        {props.name}
      </Text>
      <Text
        color="#CDFF9B"
        modifiers={[padding(0, 6, 0, 2)]}
        style={{ fontSize: 32, fontWeight: "800" }}
      >
        {String(props.streak)}
      </Text>
      <Text
        color="#E4EAE5"
        maxLines={1}
        overflow="ellipsis"
        style={{ fontSize: 12, fontWeight: "500" }}
      >
        {props.subLabel}
      </Text>
    </Column>
  );
}

export const CountdownGoalWidget = createWidget<CountdownWidgetProps>(
  COUNTDOWN_WIDGET_NAME,
  CountdownGoalWidgetLayout,
  DEFAULT_COUNTDOWN,
);

export const StreakGoalWidget = createWidget<StreakWidgetProps>(
  STREAK_WIDGET_NAME,
  StreakGoalWidgetLayout,
  DEFAULT_STREAK,
);
