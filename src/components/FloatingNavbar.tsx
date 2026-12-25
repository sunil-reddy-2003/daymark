import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Dimensions, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Mask, Path, Rect } from "react-native-svg";
import Animated, {
  Easing,
  SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { BookOpen, CheckSquare2, CircleUserRound, House, Target } from "lucide-react-native";

import { useAuth } from "../features/user/context/AuthContext";
import { getThemeById } from "../theme/themes";

export type NavTab = "tasks" | "goals" | "home" | "diary" | "user";

interface NavItemConfig {
  key: NavTab;
  label: string;
  icon: typeof House;
}

const NAV_ITEMS: readonly NavItemConfig[] = [
  { key: "tasks", label: "Task", icon: CheckSquare2 },
  { key: "goals", label: "Goals", icon: Target },
  { key: "home", label: "Home", icon: House },
  { key: "diary", label: "Diary", icon: BookOpen },
  { key: "user", label: "User", icon: CircleUserRound },
] as const;

const TAB_INDEX: Record<NavTab, number> = {
  tasks: 0,
  goals: 1,
  home: 2,
  diary: 3,
  user: 4,
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

const BAR_HEIGHT = 68;
const RISE = 22;
const SVG_HEIGHT = BAR_HEIGHT + RISE;
const CORNER_RADIUS = BAR_HEIGHT / 2;
const TOP_Y = RISE;

const ACTIVE_CIRCLE_SIZE = 58;
const ITEM_HIT_WIDTH = 66;

const NOTCH_HALF = 55;
const SHOULDER_CTRL = 35;
const VALLEY_CTRL = 40;
const VALLEY_DEPTH = 48;
const CRADLE_CLEAR = NOTCH_HALF + 16;
// Small flat space between the rounded bar end and the dip
const END_GAP = 3;
// Icon positions from the reference (Task selected), as a share of bar width
const END_TAB_ICONS = [0.493, 0.611, 0.718, 0.84];

const COLORS = {
  surface: "#ebf1ed",
  leaf: "#b9cabe",
  emerald: "#121212",
  muted: "#50605a",
  shadow: "#121212",
} as const;

const NOTCH_SPRING = { damping: 32, stiffness: 420, mass: 0.6 };
const ITEM_SPRING = { damping: 30, stiffness: 440, mass: 0.55 };

interface NavbarLayoutMetrics {
  activeX: number;
  centers: number[];
}

/**
 * Computes mirror-symmetrical horizontal centers for all 5 tabs given the bar
 * width and active tab index `k` (0..4), and groups unfocused icons closer
 * together in the remaining space on each side.
 */
function computeNavbarLayout(width: number, k: number): NavbarLayoutMetrics {
  const count = NAV_ITEMS.length;
  const minActiveX = CORNER_RADIUS + NOTCH_HALF + END_GAP;
  const maxActiveX = width - minActiveX;
  const activeX = minActiveX + (k / (count - 1)) * (maxActiveX - minActiveX);

  // First and last tab: use the reference spacing (mirrored for the last tab)
  if (k === 0) {
    return { activeX, centers: [activeX, ...END_TAB_ICONS.map((p) => p * width)] };
  }
  if (k === count - 1) {
    const mirrored = END_TAB_ICONS.map((p) => (1 - p) * width).reverse();
    return { activeX, centers: [...mirrored, activeX] };
  }

  const leftCount = k;
  const rightCount = count - 1 - k;

  const leftStart = CORNER_RADIUS + 8;
  const leftEnd = activeX - CRADLE_CLEAR;
  const rightStart = activeX + CRADLE_CLEAR;
  const rightEnd = width - (CORNER_RADIUS + 8);

  const availLeft = Math.max(0, leftEnd - leftStart);
  const availRight = Math.max(0, rightEnd - rightStart);
  const targetStep = Math.min(50, Math.max(38, (width - 150) / 4));

  const centers: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i === k) {
      centers.push(activeX);
    } else if (i < k) {
      if (leftCount === 1) {
        centers.push(leftStart + availLeft * 0.45);
      } else {
        const maxStep = availLeft / (leftCount - 1);
        const step = Math.min(targetStep, maxStep);
        const groupWidth = step * (leftCount - 1);
        const groupStart = leftStart + (availLeft - groupWidth) / 2;
        centers.push(groupStart + i * step);
      }
    } else {
      const rIdx = i - k - 1;
      if (rightCount === 1) {
        centers.push(rightStart + availRight * 0.55);
      } else {
        const maxStep = availRight / (rightCount - 1);
        const step = Math.min(targetStep, maxStep);
        const groupWidth = step * (rightCount - 1);
        const groupStart = rightStart + (availRight - groupWidth) / 2;
        centers.push(groupStart + rIdx * step);
      }
    }
  }

  return { activeX, centers };
}

/**
 * Draws the symmetrical concave U-cradle cutout centered at `cx`.
 * Used inside an SVG `<Mask>` over a pure stadium `<Rect>`.
 */
function buildNotchCutoutPath(cx: number): string {
  "worklet";
  const top = TOP_Y - 4;
  const shoulderY = TOP_Y;
  const valleyY = TOP_Y + VALLEY_DEPTH;

  return [
    `M ${cx - NOTCH_HALF} ${top}`,
    `L ${cx - NOTCH_HALF} ${shoulderY}`,
    `C ${cx - SHOULDER_CTRL} ${shoulderY} ${cx - VALLEY_CTRL} ${valleyY} ${cx} ${valleyY}`,
    `C ${cx + VALLEY_CTRL} ${valleyY} ${cx + SHOULDER_CTRL} ${shoulderY} ${cx + NOTCH_HALF} ${shoulderY}`,
    `L ${cx + NOTCH_HALF} ${top}`,
    "Z",
  ].join(" ");
}

interface FloatingNavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

function FloatingNavbar({ activeTab, onSelectTab }: FloatingNavbarProps) {
  const { preferences } = useAuth();
  const theme = getThemeById(preferences.themeId);
  const [barWidth, setBarWidth] = useState(() =>
    Math.round(Dimensions.get("window").width * 0.94),
  );
  const activeIdx = TAB_INDEX[activeTab];
  const layout = useMemo(
    () => computeNavbarLayout(barWidth, activeIdx),
    [barWidth, activeIdx],
  );
  const activeCenterX = useSharedValue(layout.activeX);

  useEffect(() => {
    activeCenterX.value = withSpring(layout.activeX, NOTCH_SPRING);
  }, [layout.activeX, activeCenterX]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measuredWidth = Math.round(event.nativeEvent.layout.width);
    if (measuredWidth > 0) {
      setBarWidth((prev) => (prev === measuredWidth ? prev : measuredWidth));
    }
  }, []);

  return (
    <View style={styles.dock}>
      <View style={styles.navbarContainer} onLayout={handleLayout}>
        <NavbarBackground
          width={barWidth}
          activeCenterX={activeCenterX}
          surfaceColor={theme.gradientTop}
        />
        <View style={styles.navigationRow}>
          {NAV_ITEMS.map((item, index) => (
            <NavTabItem
              key={item.key}
              item={item}
              targetCenterX={layout.centers[index]}
              selected={activeTab === item.key}
              activeCircleColor={theme.gradientMid}
              mutedColor={theme.muted}
              onPress={onSelectTab}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

interface NavbarBackgroundProps {
  width: number;
  activeCenterX: SharedValue<number>;
  surfaceColor: string;
}

const NavbarBackground = memo(function NavbarBackground({
  width,
  activeCenterX,
  surfaceColor,
}: NavbarBackgroundProps) {
  const notchCutoutProps = useAnimatedProps(() => ({
    d: width > 0 ? buildNotchCutoutPath(activeCenterX.value) : "",
  }));

  if (width <= 0) {
    return null;
  }

  return (
    <View style={styles.svgLayer} pointerEvents="none">
      <Svg
        width={width}
        height={SVG_HEIGHT + 12}
        viewBox={`0 0 ${width} ${SVG_HEIGHT + 12}`}
      >
        <Defs>
          <Mask id="navbar-pill-mask">
            <Rect
              x={0}
              y={TOP_Y}
              width={width}
              height={BAR_HEIGHT}
              rx={CORNER_RADIUS}
              ry={CORNER_RADIUS}
              fill="#FFFFFF"
            />
            <AnimatedPath animatedProps={notchCutoutProps} fill="#000000" />
          </Mask>
        </Defs>
        <Rect
          x={0}
          y={TOP_Y}
          width={width}
          height={BAR_HEIGHT}
          rx={CORNER_RADIUS}
          ry={CORNER_RADIUS}
          fill={COLORS.shadow}
          fillOpacity={0.07}
          transform="translate(0, 4)"
          mask="url(#navbar-pill-mask)"
        />
        <Rect
          x={0}
          y={TOP_Y}
          width={width}
          height={BAR_HEIGHT}
          rx={CORNER_RADIUS}
          ry={CORNER_RADIUS}
          fill={surfaceColor}
          mask="url(#navbar-pill-mask)"
        />
      </Svg>
    </View>
  );
});

interface NavTabItemProps {
  item: NavItemConfig;
  targetCenterX: number;
  selected: boolean;
  activeCircleColor: string;
  mutedColor: string;
  onPress: (tab: NavTab) => void;
}

const NavTabItem = memo(function NavTabItem({
  item,
  targetCenterX,
  selected,
  activeCircleColor,
  mutedColor,
  onPress,
}: NavTabItemProps) {
  const Icon = item.icon;
  const centerX = useSharedValue(targetCenterX);
  const selection = useSharedValue(selected ? 1 : 0);
  const pressScale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    centerX.value = withSpring(targetCenterX, NOTCH_SPRING);
  }, [targetCenterX, centerX]);

  useEffect(() => {
    selection.value = withSpring(selected ? 1 : 0, ITEM_SPRING);
  }, [selected, selection]);

  useEffect(() => {
    pressScale.value = pressed
      ? withTiming(0.94, { duration: 90, easing: Easing.out(Easing.quad) })
      : withSpring(1, { damping: 18, stiffness: 260, mass: 0.6 });
  }, [pressed, pressScale]);

  const handlePress = useCallback(() => {
    onPress(item.key);
  }, [item.key, onPress]);

  const handlePressIn = useCallback(() => {
    setPressed(true);
  }, []);

  const handlePressOut = useCallback(() => {
    setPressed(false);
  }, []);

  const slotAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: centerX.value - ITEM_HIT_WIDTH / 2 }],
  }));

  const contentAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -21 * selection.value },
      { scale: pressScale.value * (0.94 + 0.08 * selection.value) },
    ],
  }));

  const circleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(selected ? 1 : 0, {
      duration: 80,
      easing: Easing.out(Easing.quad),
    }),
    transform: [
      {
        scale: 0.76 + selection.value * 0.24,
      },
    ],
  }));

  return (
    <Animated.View style={[styles.tabSlot, slotAnimatedStyle]}>
      <Pressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={item.label}
        style={styles.tabButton}
      >
        <Animated.View style={[styles.tabInner, contentAnimatedStyle]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeCircle,
              { backgroundColor: activeCircleColor },
              circleAnimatedStyle,
            ]}
          />
          <Icon
            size={selected ? 22 : 20}
            color={selected ? COLORS.emerald : mutedColor}
            strokeWidth={selected ? 2.25 : 1.9}
          />
          {selected ? (
            <Text style={[styles.label, styles.labelActive]}>
              {item.label}
            </Text>
          ) : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  dock: {
    width: "100%",
    backgroundColor: "transparent",
    paddingTop: 2,
    paddingBottom: 10,
    alignItems: "center",
    overflow: "visible",
  },
  navbarContainer: {
    width: "94%",
    height: BAR_HEIGHT,
    position: "relative",
    overflow: "visible",
  },
  svgLayer: {
    position: "absolute",
    top: -RISE,
    left: 0,
    right: 0,
    height: SVG_HEIGHT + 12,
    overflow: "visible",
  },
  navigationRow: {
    width: "100%",
    height: BAR_HEIGHT,
    position: "relative",
    overflow: "visible",
    zIndex: 2,
  },
  tabSlot: {
    position: "absolute",
    top: 0,
    left: 0,
    width: ITEM_HIT_WIDTH,
    height: BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  tabButton: {
    width: "100%",
    height: BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  tabInner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  activeCircle: {
    position: "absolute",
    width: ACTIVE_CIRCLE_SIZE,
    height: ACTIVE_CIRCLE_SIZE,
    borderRadius: ACTIVE_CIRCLE_SIZE / 2,
    backgroundColor: COLORS.leaf,
    shadowColor: COLORS.emerald,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  label: {
    width: "100%",
    marginTop: 3,
    fontSize: 11.5,
    lineHeight: 15,
    textAlign: "center",
  },
  labelActive: {
    fontWeight: "700",
    color: COLORS.emerald,
  },
});

export default memo(FloatingNavbar);