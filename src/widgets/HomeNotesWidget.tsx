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

export interface WidgetNoteItem {
  id: string;
  title: string;
}

export interface HomeNotesWidgetProps {
  notes: WidgetNoteItem[];
  totalCount: number;
  completingIds?: string[];
}

export const HOME_NOTES_WIDGET_NAME = "HomeNotesWidget";

const DEFAULT_PROPS: HomeNotesWidgetProps = {
  notes: [],
  totalCount: 0,
  completingIds: [],
};

function HomeNotesWidgetLayout(props: HomeNotesWidgetProps) {
  "widget";

  const notes = props.notes ?? [];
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
          modifiers={[openURL("dailio://home")]}
          style={{
            fontSize: 18,
            fontWeight: "800",
          }}
        >
          Common Tasks
        </Text>
        <Button {...({ target: "common:add" } as Record<string, unknown>)}>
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
      ) : notes.length === 0 ? (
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
          {notes.map((note) => {
            const isCompleting = completingIds.indexOf(note.id) !== -1;
            return (
              <Row
                key={note.id}
                verticalAlignment="center"
                modifiers={[fillMaxWidth(), padding(0, 5, 0, 5)]}
              >
                <Button {...({ target: `common:complete:${note.id}` } as Record<string, unknown>)}>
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
                  {note.title}
                </Text>
                <Spacer modifiers={[width(6)]} />
                <Button {...({ target: `common:delete:${note.id}` } as Record<string, unknown>)}>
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

const HomeNotesWidget = createWidget(
  HOME_NOTES_WIDGET_NAME,
  HomeNotesWidgetLayout,
  DEFAULT_PROPS,
);

export default HomeNotesWidget;
