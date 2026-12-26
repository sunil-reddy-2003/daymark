import { Button, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  clip,
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
  Shapes,
  size,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

export type CountdownWidgetStatus = "empty" | "active" | "paused" | "completed";

export interface CountdownWidgetProps {
  name: string;
  status: CountdownWidgetStatus;
  statusLabel: string;
  valueLabel: string;
  unitLabel: string;
}

export interface StreakWidgetProps {
  id: string;
  name: string;
  streak: number;
  checkedInToday: boolean;
  statusLabel: string;
}

export const COUNTDOWN_WIDGET_NAME = "CountdownGoalWidget";
export const STREAK_WIDGET_NAME = "StreakGoalWidget";

const DEFAULT_COUNTDOWN: CountdownWidgetProps = {
  name: "No goal yet",
  status: "empty",
  statusLabel: "EMPTY",
  valueLabel: "—",
  unitLabel: "Add in Dailio",
};

const DEFAULT_STREAK: StreakWidgetProps = {
  id: "",
  name: "No streak yet",
  streak: 0,
  checkedInToday: false,
  statusLabel: "CHECK IN",
};

function CountdownGoalWidgetLayout(props: CountdownWidgetProps) {
  "widget";

  const status = props.status ?? "empty";
  const isPaused = status === "paused";
  const isCompleted = status === "completed";

  // Distinct state colors: Active (#ebf1ed), Paused (#81938a), Completed (#b9cabe)
  const bg = isPaused ? "#81938a" : isCompleted ? "#b9cabe" : "#ebf1ed";
  const primaryInk = isPaused ? "#ebf1ed" : "#121212";
  const secondaryInk = isPaused ? "#ebf1ed" : "#50605a";

  return (
    <Column
      verticalArrangement="spaceBetween"
      horizontalAlignment="start"
      modifiers={[
        fillMaxSize(),
        clip(Shapes.RoundedCorner(24)),
        background(bg),
        paddingAll(16),
      ]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
        <Image
          source={{ uri: "ic_widget_target" }}
          contentDescription="Goal"
          {...({ tint: primaryInk } as Record<string, unknown>)}
          modifiers={[size(24, 24)]}
        />
        <Spacer modifiers={[width(8)]} />
        <Column horizontalAlignment="start">
          <Text
            color={primaryInk}
            maxLines={1}
            overflow="ellipsis"
            style={{ fontSize: 15, fontWeight: "800" }}
          >
            {props.name}
          </Text>
          <Text
            color={secondaryInk}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: "700" }}
          >
            {props.statusLabel}
          </Text>
        </Column>
      </Row>

      <Row verticalAlignment="bottom" modifiers={[fillMaxWidth()]}>
        <Text
          color={primaryInk}
          style={{ fontSize: 38, fontWeight: "800" }}
        >
          {props.valueLabel}
        </Text>
        <Spacer modifiers={[width(6)]} />
        <Text
          color={secondaryInk}
          maxLines={1}
          overflow="ellipsis"
          style={{ fontSize: 12, fontWeight: "600" }}
        >
          {props.unitLabel}
        </Text>
      </Row>
    </Column>
  );
}

function StreakGoalWidgetLayout(props: StreakWidgetProps) {
  "widget";

  const checked = Boolean(props.checkedInToday);
  // Distinct state colors: Checked in (#2d2e2b deep charcoal), Not checked in (#ebf1ed light)
  const bg = checked ? "#2d2e2b" : "#ebf1ed";
  const primaryInk = checked ? "#ebf1ed" : "#121212";
  const statusInk = checked ? "#b9cabe" : "#D94B43";
  const target = props.id ? `streak:checkin:${props.id}` : "streak:none";

  return (
    <Button {...({ target } as Record<string, unknown>)} enabled={Boolean(props.id) && !checked}>
      <Column
        verticalArrangement="spaceBetween"
        horizontalAlignment="start"
        modifiers={[
          fillMaxSize(),
          clip(Shapes.RoundedCorner(24)),
          background(bg),
          paddingAll(16),
        ]}
      >
        <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
          <Image
            source={{ uri: "ic_widget_flame" }}
            contentDescription="Streak"
            {...({ tint: primaryInk } as Record<string, unknown>)}
            modifiers={[size(24, 24)]}
          />
          <Spacer modifiers={[width(8)]} />
          <Column horizontalAlignment="start">
            <Text
              color={primaryInk}
              maxLines={1}
              overflow="ellipsis"
              style={{ fontSize: 15, fontWeight: "800" }}
            >
              {props.name}
            </Text>
            <Text
              color={statusInk}
              maxLines={1}
              style={{ fontSize: 10, fontWeight: "700" }}
            >
              {props.statusLabel}
            </Text>
          </Column>
        </Row>

        <Text
          color={primaryInk}
          style={{ fontSize: 42, fontWeight: "800" }}
        >
          {String(props.streak)}
        </Text>
      </Column>
    </Button>
  );
}

export const CountdownGoalWidget = createWidget(
  COUNTDOWN_WIDGET_NAME,
  CountdownGoalWidgetLayout,
  DEFAULT_COUNTDOWN,
);

export const StreakGoalWidget = createWidget(
  STREAK_WIDGET_NAME,
  StreakGoalWidgetLayout,
  DEFAULT_STREAK,
);
