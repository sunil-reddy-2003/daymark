import { Box, Column, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  clip,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  paddingAll,
  Shapes,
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
}

export const HOME_NOTES_WIDGET_NAME = "HomeNotesWidget";
export const HOME_NOTES_OPEN_URL = "daymark://home";
export const HOME_NOTES_COMPOSE_URL = "daymark://home?compose=1";

const DEFAULT_PROPS: HomeNotesWidgetProps = {
  notes: [],
  totalCount: 0,
};

function HomeNotesWidgetLayout(props: HomeNotesWidgetProps) {
  "widget";

  const notes = props.notes ?? [];
  const totalCount = props.totalCount ?? 0;
  const visibleNotes = notes.slice(0, 5);
  const remainingCount = notes.length - visibleNotes.length;

  return (
    <Column
      modifiers={[
        fillMaxSize(),
        clip(Shapes.RoundedCorner(24)),
        background("#203D43"),
        paddingAll(16),
      ]}
    >
      <Row
        verticalAlignment="center"
        horizontalArrangement="spaceBetween"
        modifiers={[fillMaxWidth()]}
      >
        <Text
          color="#F6F8F4"
          modifiers={[openURL(HOME_NOTES_OPEN_URL)]}
          style={{
            fontSize: 18,
            fontWeight: "700",
          }}
        >
          Notes
        </Text>
        <Box
          contentAlignment="center"
          modifiers={[
            width(48),
            height(32),
            clip(Shapes.RoundedCorner(16)),
            background("#CDFF9B"),
            openURL(HOME_NOTES_COMPOSE_URL),
          ]}
        >
          <Text
            color="#203D43"
            style={{
              fontSize: 21,
              fontWeight: "600",
            }}
          >
            +
          </Text>
        </Box>
      </Row>

      <Column
        verticalArrangement={notes.length === 0 ? "center" : "top"}
        horizontalAlignment={notes.length === 0 ? "center" : "start"}
        modifiers={[
          fillMaxSize(),
          padding(0, 12, 0, 0),
          openURL(HOME_NOTES_OPEN_URL),
        ]}
      >
        {totalCount === 0 ? (
          <Text
            color="#CBD6D8"
            style={{
              fontSize: 15,
              fontWeight: "500",
              textAlign: "center",
            }}
          >
            No notes yet
          </Text>
        ) : notes.length === 0 ? (
          <Text
            color="#CDFF9B"
            style={{
              fontSize: 15,
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            All notes done!
          </Text>
        ) : (
          <Column
            verticalArrangement="top"
            horizontalAlignment="start"
            modifiers={[fillMaxWidth()]}
          >
            {visibleNotes.map((note) => (
              <Row
                key={note.id}
                verticalAlignment="center"
                modifiers={[fillMaxWidth(), padding(0, 3, 0, 3)]}
              >
                <Text
                  color="#CDFF9B"
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  ○
                </Text>
                <Spacer modifiers={[width(8)]} />
                <Text
                  color="#F6F8F4"
                  maxLines={1}
                  overflow="ellipsis"
                  style={{
                    fontSize: 14,
                    fontWeight: "500",
                  }}
                >
                  {note.title}
                </Text>
              </Row>
            ))}
            {remainingCount > 0 ? (
              <Text
                color="#A8B8BC"
                modifiers={[padding(0, 4, 0, 0)]}
                style={{
                  fontSize: 12,
                  fontWeight: "500",
                }}
              >
                +{remainingCount} more
              </Text>
            ) : null}
          </Column>
        )}
      </Column>
    </Column>
  );
}

const HomeNotesWidget = createWidget<HomeNotesWidgetProps>(
  HOME_NOTES_WIDGET_NAME,
  HomeNotesWidgetLayout,
  DEFAULT_PROPS,
);

export default HomeNotesWidget;
