import { hexToRgba } from "../../../theme/themes";
import React, { useEffect } from "react";
import { useTheme } from "../../../theme/useTheme";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { ArrowUpRight } from "lucide-react-native";
import ScreenGradientBackground from "../../../components/ScreenGradientBackground";
import { ActivityCategory, DetailedActivityStats } from "../types/user";
import ActivityDetailView from "./ActivityDetailView";
import {
  CARD_INSET,
  CARD_NUMBER,
  CARD_TITLE,
  CARD_SUBTITLE,
  DETAIL_TITLE,
  WIDE_SUBTITLE_WIDTH,
} from "./sharedText";

export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SharedCardSnapshot {
  category: ActivityCategory;
  title: string;
  value: string;
  subtitle: string;
  rect: CardRect;
  /** Measured from the card's real text, so font size settings cannot shift them */
  titleRect: CardRect;
  numberRect: CardRect;
  subtitleRect: CardRect;
}

/** Kept at 2000ms for visual debugging. Reduce to ~420–460ms for production. */
export const DEFAULT_TRANSITION_DURATION_MS = 500;

interface SharedActivityOverlayProps {
  snapshot: SharedCardSnapshot;
  containerSize: { width: number; height: number };
  ownerId: string;
  details: DetailedActivityStats;
  closing: boolean;
  durationMs?: number;
  onCloseRequest: () => void;
  onCloseComplete: () => void;
}

const EASING_IN_OUT = Easing.inOut(Easing.cubic);
/** Below this point of the animation we show an exact copy of the card's own text */
const REST = 0.04;

export default function SharedActivityOverlay({
  snapshot,
  containerSize,
  ownerId,
  details,
  closing,
  durationMs = DEFAULT_TRANSITION_DURATION_MS,
  onCloseRequest,
  onCloseComplete,
}: SharedActivityOverlayProps) {
  const theme = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!closing) {
      progress.value = withTiming(1, { duration: durationMs, easing: EASING_IN_OUT });
    } else {
      progress.value = withTiming(
        0,
        { duration: durationMs, easing: EASING_IN_OUT },
        (finished) => {
          if (finished) runOnJS(onCloseComplete)();
        },
      );
    }
  }, [closing, durationMs, onCloseComplete, progress]);

  const { rect, titleRect, numberRect, subtitleRect } = snapshot;
  const fullW = Math.max(containerSize.width, 1);
  const fullH = Math.max(containerSize.height, 1);
  const isWide = snapshot.category === "diary";

  // Start: the measured position of each text on the card
  const titleStartX = titleRect.x;
  // centres the scaled large title on the card title's line
  const titleStartY = titleRect.y + (titleRect.height * (1 - (26 * (12 / 21)) / 16)) / 2;
  const numStartX = numberRect.x;
  const numStartY = numberRect.y;
  const grow = 36 / 26;
  const subStartX = subtitleRect.x;
  const subStartY = subtitleRect.y;

  // End: exactly where ActivityDetailView draws each text
  const titleEndX = 72; // 20 + 40 back button + 12 gap
  const titleEndY = 19; // 12 + (40 - 26) / 2
  const numEndX = 41; // 20 + 1 border + 20 padding
  const numEndY = 89; // 12 + 40 + 16 + 1 + 20
  const subEndX = 41;
  const subEndY = 131; // 89 + 40 + 2

  const cardStyle = useAnimatedStyle(() => ({
    left: interpolate(progress.value, [0, 1], [rect.x, 0]),
    top: interpolate(progress.value, [0, 1], [rect.y, 0]),
    width: interpolate(progress.value, [0, 1], [rect.width, fullW]),
    height: interpolate(progress.value, [0, 1], [rect.height, fullH]),
    borderRadius: interpolate(progress.value, [0, 1], [22, 0]),
  }));

  const alignedGradientStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -interpolate(progress.value, [0, 1], [rect.x, 0]) },
      { translateY: -interpolate(progress.value, [0, 1], [rect.y, 0]) },
    ],
  }));

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.2]),
  }));

  const frostedTintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.5], [1, 0], "clamp"),
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.28, 0.86], [0, 1], "clamp"),
  }));

  // The arrow lives in the overlay too, so it is already there when the card lands
  const arrowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.3], [1, 0], "clamp"),
  }));

  // Title and number stay solid until the very last frame, then swap in one step.
  // No cross-fade, so there are never two visible copies.
  const restStyle = useAnimatedStyle(() => ({
    opacity: progress.value < REST ? 1 : 0,
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: progress.value < REST || progress.value >= 0.999 ? 0 : 1,
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [titleStartX, titleEndX]) },
      { translateY: interpolate(progress.value, [0, 1], [titleStartY, titleEndY]) },
      { scale: interpolate(progress.value, [0, 1], [12 / 21, 1]) },
    ],
  }));

  // One number for the whole trip: the card's own text, just scaled up
  const smallNumStyle = useAnimatedStyle(() => ({
    opacity: progress.value >= 0.999 ? 0 : 1,
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [numStartX, numEndX]) },
      {
        translateY: interpolate(
          progress.value,
          [0, 1],
          [numStartY, numEndY + (40 - 32 * grow) / 2],
        ),
      },
      { scale: interpolate(progress.value, [0, 1], [1, grow]) },
    ],
  }));

  const subStyle = useAnimatedStyle(() => ({
    opacity:
      progress.value < REST
        ? 0
        : interpolate(progress.value, [0.52, 0.68], [1, 0], "clamp"),
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [subStartX, subEndX]) },
      { translateY: interpolate(progress.value, [0, 1], [subStartY, subEndY]) },
    ],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 30 }]} pointerEvents="box-none">
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: "#121212" }, scrimStyle]}
      />

      <Animated.View style={[{ position: "absolute", overflow: "hidden" }, cardStyle]}>
        <Animated.View
          pointerEvents="none"
          style={[
            { position: "absolute", left: 0, top: 0, width: fullW, height: fullH },
            alignedGradientStyle,
          ]}
        >
          <ScreenGradientBackground />
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: hexToRgba(theme.surface, 0.48),
              borderRadius: 22,
              borderWidth: 1,
              borderColor: hexToRgba(theme.surface, 0.85),
            },
            frostedTintStyle,
          ]}
        />

        <Animated.View
          style={[
            { position: "absolute", left: 0, top: 0, width: fullW, height: fullH },
            contentStyle,
          ]}
        >
          <ActivityDetailView
            category={snapshot.category}
            ownerId={ownerId}
            details={details}
            onBack={onCloseRequest}
            sharedProgress={progress}
            closing={closing}
          />
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              right: 15, // card's 14 + 1 border
              top: 15,
              width: 28,
              height: 28,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "transparent",
            },
            arrowStyle,
          ]}
        >
          <ArrowUpRight size={16} color="#121212" strokeWidth={2.8} />
        </Animated.View>

        {/* Same layout as ActivityCard, so nothing moves on tap or on landing */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              width: rect.width,
              height: rect.height,
              padding: CARD_INSET,
              justifyContent: "space-between",
            },
            restStyle,
          ]}
        >
          <View style={{ paddingRight: 34 }}>
            <Text numberOfLines={1} style={CARD_TITLE}>
              {snapshot.title}
            </Text>
          </View>
          <View
            style={[
              { marginTop: isWide ? 4 : 8 },
              isWide && {
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "space-between",
              },
            ]}
          >
            {/* kept only to hold the space; the moving number is drawn separately */}
            <Text style={[CARD_NUMBER, { opacity: 0 }]}>{snapshot.value}</Text>
            <Text
              numberOfLines={1}
              style={[
                CARD_SUBTITLE,
                isWide && { width: WIDE_SUBTITLE_WIDTH, textAlign: "right", marginBottom: 4 },
              ]}
            >
              {snapshot.subtitle}
            </Text>
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.Text
        pointerEvents="none"
        style={[styles.floating, DETAIL_TITLE, titleStyle]}
      >
        {snapshot.title}
      </Animated.Text>

      <Animated.Text
        pointerEvents="none"
        style={[styles.floating, CARD_NUMBER, smallNumStyle]}
      >
        {snapshot.value}
      </Animated.Text>

      <Animated.Text
        pointerEvents="none"
        style={[
          styles.floating,
          CARD_SUBTITLE,
          { width: WIDE_SUBTITLE_WIDTH, textAlign: isWide ? "right" : "left" },
          subStyle,
        ]}
      >
        {snapshot.subtitle}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // fixed width so the phone never cuts the text to "0 act..."
  floating: { position: "absolute", left: 0, top: 0, width: 240, transformOrigin: "left top" },
});