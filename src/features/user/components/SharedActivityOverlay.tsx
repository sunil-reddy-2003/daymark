import React, { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import ScreenGradientBackground from "../../../components/ScreenGradientBackground";
import { ActivityCategory, DetailedActivityStats } from "../types/user";
import ActivityDetailView from "./ActivityDetailView";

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
}

interface SharedActivityOverlayProps {
  snapshot: SharedCardSnapshot;
  containerSize: { width: number; height: number };
  ownerId: string;
  details: DetailedActivityStats;
  closing: boolean;
  onCloseRequest: () => void;
  onCloseComplete: () => void;
}

const EXPAND_DURATION_MS = 460;
const COLLAPSE_DURATION_MS = 460;
const EASING_IN_OUT = Easing.inOut(Easing.cubic);

export default function SharedActivityOverlay({
  snapshot,
  containerSize,
  ownerId,
  details,
  closing,
  onCloseRequest,
  onCloseComplete,
}: SharedActivityOverlayProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!closing) {
      progress.value = withTiming(1, {
        duration: EXPAND_DURATION_MS,
        easing: EASING_IN_OUT,
      });
    } else {
      progress.value = withTiming(
        0,
        { duration: COLLAPSE_DURATION_MS, easing: EASING_IN_OUT },
        (finished) => {
          if (finished) runOnJS(onCloseComplete)();
        },
      );
    }
  }, [closing, onCloseComplete, progress]);

  const { rect } = snapshot;
  const fullW = Math.max(containerSize.width, 1);
  const fullH = Math.max(containerSize.height, 1);

  // Outer wrapper reaches opacity 0 BEFORE unmount so the final JS unmount frame is invisible.
  const overlayFadeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.14, 1], [0, 1, 1]),
  }));

  // 1. Expanding card container silhouette (GPU transform-only size/position + radius)
  const cardStyle = useAnimatedStyle(() => {
    const x = interpolate(progress.value, [0, 1], [rect.x, 0]);
    const y = interpolate(progress.value, [0, 1], [rect.y, 0]);
    const w = interpolate(progress.value, [0, 1], [rect.width, fullW]);
    const h = interpolate(progress.value, [0, 1], [rect.height, fullH]);
    const radius = interpolate(progress.value, [0, 1], [22, 0]);
    return {
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: radius,
    };
  });

  // 2. Fixed full-screen gradient fades in inside the expanding card (never re-rasterized on Android)
  const gradientOpacityStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.72], [0, 1]),
  }));

  // 3. Soft scrim fading behind the expanding card
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.3]),
  }));

  // 4. Shared-element Title flying from card top-left to screen heading (72, 19)
  const isFullWidth = snapshot.category === "diary";
  const titleStartX = rect.x + 16;
  const titleStartY = rect.y + 16;
  const titleStyle = useAnimatedStyle(() => {
    const tx = interpolate(progress.value, [0, 1], [titleStartX, 72]);
    const ty = interpolate(progress.value, [0, 1], [titleStartY, 19]);
    const scale = interpolate(progress.value, [0, 1], [12 / 21, 1]);
    return {
      opacity: interpolate(progress.value, [0, 0.12, 0.84, 1], [0, 1, 1, 0]),
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
    };
  });

  // 5. Shared-element Big Number flying from card bottom-left to hero slot (40, 88)
  const numStartX = rect.x + 16;
  const numStartY = rect.y + (isFullWidth ? 40 : rect.height - 52);
  const numStyle = useAnimatedStyle(() => {
    const tx = interpolate(progress.value, [0, 1], [numStartX, 40]);
    const ty = interpolate(progress.value, [0, 1], [numStartY, 88]);
    const scale = interpolate(progress.value, [0, 1], [26 / 36, 1]);
    return {
      opacity: interpolate(progress.value, [0, 0.12, 0.84, 1], [0, 1, 1, 0]),
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
    };
  });

  // 6. Shared-element Subtitle flying from card bottom to hero subtitle slot (40, 130)
  const subStartX = isFullWidth ? rect.x + rect.width - 116 : rect.x + 16;
  const subStartY = isFullWidth ? rect.y + 52 : rect.y + rect.height - 24;
  const subStyle = useAnimatedStyle(() => {
    const tx = interpolate(progress.value, [0, 1], [subStartX, 40]);
    const ty = interpolate(progress.value, [0, 1], [subStartY, 130]);
    return {
      opacity: interpolate(progress.value, [0, 0.12, 0.84, 1], [0, 1, 1, 0]),
      transform: [{ translateX: tx }, { translateY: ty }],
    };
  });

  // 7. Remaining detailed content fades & slides in during the second half
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.35, 0.92], [0, 1]),
    transform: [{ translateY: interpolate(progress.value, [0.35, 1], [16, 0]) }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { zIndex: 30 }, overlayFadeStyle]}
      pointerEvents="box-none"
    >
      {/* Subtle scrim */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#121212" },
          scrimStyle,
        ]}
      />

      {/* Physically expanding card — solid base stays clean, fades via overlayFadeStyle at unmount */}
      <Animated.View
        style={[
          {
            position: "absolute",
            overflow: "hidden",
            backgroundColor: "#ebf1ed",
          },
          cardStyle,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              width: fullW,
              height: fullH,
            },
            gradientOpacityStyle,
          ]}
        >
          <ScreenGradientBackground />
        </Animated.View>

        <Animated.View
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              width: fullW,
              height: fullH,
            },
            contentStyle,
          ]}
        >
          <ActivityDetailView
            category={snapshot.category}
            ownerId={ownerId}
            details={details}
            onBack={onCloseRequest}
            sharedProgress={progress}
          />
        </Animated.View>
      </Animated.View>

      {/* Shared-element Title layer */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
            transformOrigin: "left top",
          },
          titleStyle,
        ]}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: 21,
            fontWeight: "800",
            color: "#121212",
            letterSpacing: -0.4,
          }}
        >
          {snapshot.title}
        </Text>
      </Animated.View>

      {/* Shared-element Number layer */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
            transformOrigin: "left top",
          },
          numStyle,
        ]}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: 36,
            fontWeight: "800",
            color: "#121212",
            lineHeight: 40,
          }}
        >
          {snapshot.value}
        </Text>
      </Animated.View>

      {/* Shared-element Subtitle layer */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
          },
          subStyle,
        ]}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontWeight: "600",
            color: "#50605a",
          }}
        >
          {snapshot.subtitle}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
