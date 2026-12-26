import { Box, Button, Column, Image, LazyColumn, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  border,
  clip,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  paddingAll,
  Shapes,
  size,
  weight,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

export interface WidgetDailyTaskItem {
  id: string;
  title: string;
}

export interface DailyTasksWidgetProps {
  tasks: WidgetDailyTaskItem[];
  totalCount: number;
  completingIds?: string[];
}

export const DAILY_TASKS_WIDGET_NAME = "DailyTasksWidget";

const DEFAULT_PROPS: DailyTasksWidgetProps = {
  tasks: [],
  totalCount: 0,
  completingIds: [],
};

function DailyTasksWidgetLayout(props: DailyTasksWidgetProps) {
  "widget";

  const tasks = props.tasks ?? [];
  const totalCount = props.totalCount ?? 0;
  const completingIds = props.completingIds ?? [];

  return (
    <Column
      modifiers={[
        fillMaxSize(),
        clip(Shapes.RoundedCorner(24)),
        background("#ebf1ed"),
        paddingAll(16),
      ]}
    >
      <Row
        verticalAlignment="center"
        horizontalArrangement="spaceBetween"
        modifiers={[fillMaxWidth()]}
      >
        <Text
          color="#121212"
          modifiers={[openURL("dailio://tasks")]}
          style={{
            fontSize: 18,
            fontWeight: "800",
          }}
        >
          Today&apos;s Tasks
        </Text>
        <Button {...({ target: "daily:add" } as Record<string, unknown>)}>
          <Box
            contentAlignment="center"
            modifiers={[
              width(46),
              height(30),
              clip(Shapes.RoundedCorner(15)),
              background("#2d2e2b"),
            ]}
          >
            <Image
              source={{ uri: "ic_widget_plus" }}
              contentDescription="Add task"
              {...({ tint: "#ebf1ed" } as Record<string, unknown>)}
              modifiers={[size(16, 16)]}
            />
          </Box>
        </Button>
      </Row>

      {totalCount === 0 ? (
        <Column
          verticalArrangement="center"
          horizontalAlignment="center"
          modifiers={[fillMaxSize(), padding(0, 8, 0, 0)]}
        >
          <Text
            color="#50605a"
            style={{
              fontSize: 14,
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            No tasks yet
          </Text>
        </Column>
      ) : tasks.length === 0 ? (
        <Column
          verticalArrangement="center"
          horizontalAlignment="center"
          modifiers={[fillMaxSize(), padding(0, 8, 0, 0)]}
        >
          <Text
            color="#2d2e2b"
            style={{
              fontSize: 14,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            All tasks completed
          </Text>
        </Column>
      ) : (
        <LazyColumn
          modifiers={[fillMaxSize(), padding(0, 10, 0, 0)]}
          horizontalAlignment="start"
        >
          {tasks.map((task) => {
            const isCompleting = completingIds.indexOf(task.id) !== -1;
            return (
              <Row
                key={task.id}
                verticalAlignment="center"
                modifiers={[fillMaxWidth(), padding(0, 5, 0, 5)]}
              >
                <Button {...({ target: `daily:complete:${task.id}` } as Record<string, unknown>)}>
                  <Box
                    contentAlignment="center"
                    modifiers={[
                      width(20),
                      height(20),
                      clip(Shapes.RoundedCorner(10)),
                      background(isCompleting ? "#2d2e2b" : "#ebf1ed"),
                      border(2, isCompleting ? "#2d2e2b" : "#81938a"),
                    ]}
                  >
                    {isCompleting ? (
                      <Image
                        source={{ uri: "ic_widget_check" }}
                        contentDescription="Completed"
                        {...({ tint: "#ebf1ed" } as Record<string, unknown>)}
                        modifiers={[size(12, 12)]}
                      />
                    ) : null}
                  </Box>
                </Button>
                <Spacer modifiers={[width(10)]} />
                <Text
                  color={isCompleting ? "#50605a" : "#121212"}
                  maxLines={1}
                  overflow="ellipsis"
                  modifiers={[weight(1)]}
                  style={{
                    fontSize: 14,
                    fontWeight: "500",
                    textDecoration: isCompleting ? "lineThrough" : "none",
                  }}
                >
                  {task.title}
                </Text>
                <Spacer modifiers={[width(6)]} />
                <Button {...({ target: `daily:delete:${task.id}` } as Record<string, unknown>)}>
                  <Box
                    contentAlignment="center"
                    modifiers={[width(28), height(28)]}
                  >
                    <Image
                      source={{ uri: "ic_widget_trash" }}
                      contentDescription="Delete task"
                      {...({ tint: "#50605a" } as Record<string, unknown>)}
                      modifiers={[size(16, 16)]}
                    />
                  </Box>
                </Button>
              </Row>
            );
          })}
        </LazyColumn>
      )}
    </Column>
  );
}

const DailyTasksWidget = createWidget(
  DAILY_TASKS_WIDGET_NAME,
  DailyTasksWidgetLayout,
  DEFAULT_PROPS,
);

export default DailyTasksWidget;
