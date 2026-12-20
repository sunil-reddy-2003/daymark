import React, { memo, useCallback, useEffect, useState } from "react";
import { Dimensions, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { BookOpen, CheckSquare2, CircleUserRound, House, Target } from "lucide-react-native";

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
const BOTTOM_Y = SVG_HEIGHT;

const ACTIVE_CIRCLE_SIZE = 66;

const NOTCH_HALF = 66;
const SHOULDER_CTRL = 36;
const VALLEY_CTRL = 40;
const VALLEY_DEPTH = 52; // dips down from TOP_Y (22) to 74, leaving 6px gap under the 66px circle

const COLORS = {
  surface: "#ebf1ed",
  leaf: "#b9cabe",
  emerald: "#121212",
  muted: "#50605a",
  shadow: "#121212",
} as const;

const NOTCH_SPRING = { damping: 21, stiffness: 210, mass: 0.78 };
const ITEM_SPRING = { damping: 20, stiffness: 220, mass: 0.72 };

function clamp(value: number, min: number, max: number): number {
  "worklet";
  return Math.min(Math.max(value, min), max);
}

/**
 * Draws the floating stadium pill with a smooth concave U-cradle centered at
 * tab index `activeIdx` (0..4). Smoothly blends into the semicircular end caps
 * when the notch approaches the left (Task) or right (User) edge so the path
 * never self-intersects on any screen width.
 */
function buildNavbarPath(width: number, activeIdx: number): string {
  "worklet";
  const left = 0;
  const right = width;
  const top = TOP_Y;
  const bottom = BOTTOM_Y;
  const r = CORNER_RADIUS;
  const slotWidth = width / NAV_ITEMS.length;
  const cx = (activeIdx + 0.5) * slotWidth;
  const valleyY = top + VALLEY_DEPTH;

  const leftFlatEnd = left + r;
  const rightFlatStart = right - r;

  const rawLeftShoulder = cx - NOTCH_HALF;
  const rawRightShoulder = cx + NOTCH_HALF;

  // 0 = full flat shoulder fits; 1 = notch fully touches the rounded end cap
  const leftEdgeT = clamp((leftFlatEnd - rawLeftShoulder) / NOTCH_HALF, 0, 1);
  const rightEdgeT = clamp((rawRightShoulder - rightFlatStart) / NOTCH_HALF, 0, 1);

  // Start at bottom-left of the pill (after the left semicircle)
  const parts: string[] = [
    `M ${leftFlatEnd} ${bottom}`,
    // Left semicircle from bottom-left (left+r, bottom) up to (left, top+r)
    `A ${r} ${r} 0 0 1 ${left} ${top + r}`,
  ];

  // Top-left transition -> left shoulder -> valley bottom
  if (leftEdgeT > 0.001) {
    // Interpolate from standard top-left cap + concave S-curve into a smooth
    // concentric cup rising from the leftmost equator (left, top+r) to (cx, valleyY).
    const capArcEndX = leftFlatEnd * (1 - leftEdgeT) + left * leftEdgeT;
    const capArcEndY = top * (1 - leftEdgeT) + (top + r) * leftEdgeT;
    const lCtrl1X =
      (rawLeftShoulder + SHOULDER_CTRL) * (1 - leftEdgeT) + left * leftEdgeT;
    const lCtrl1Y = top * (1 - leftEdgeT) + (valleyY - 6) * leftEdgeT;
    const lCtrl2X =
      (cx - VALLEY_CTRL) * (1 - leftEdgeT) + (cx - r * 0.48) * leftEdgeT;

    if (leftEdgeT < 0.999) {
      parts.push(`Q ${left} ${top} ${capArcEndX} ${capArcEndY}`);
    }
    const clampedShoulderX = Math.max(leftFlatEnd, rawLeftShoulder);
    if (leftEdgeT < 0.05 && clampedShoulderX > leftFlatEnd) {
      parts.push(`L ${clampedShoulderX} ${top}`);
    }
    parts.push(
      `C ${lCtrl1X} ${lCtrl1Y} ${lCtrl2X} ${valleyY} ${cx} ${valleyY}`,
    );
  } else {
    parts.push(`A ${r} ${r} 0 0 1 ${leftFlatEnd} ${top}`);
    parts.push(`L ${rawLeftShoulder} ${top}`);
    parts.push(
      `C ${cx - SHOULDER_CTRL} ${top} ${cx - VALLEY_CTRL} ${valleyY} ${cx} ${valleyY}`,
    );
  }

  // Valley bottom -> right shoulder -> top-right transition
  if (rightEdgeT > 0.001) {
    const rCtrl1X =
      (cx + VALLEY_CTRL) * (1 - rightEdgeT) + (cx + r * 0.48) * rightEdgeT;
    const rCtrl2X =
      (rawRightShoulder - SHOULDER_CTRL) * (1 - rightEdgeT) + right * rightEdgeT;
    const rCtrl2Y = top * (1 - rightEdgeT) + (valleyY - 6) * rightEdgeT;
    const capArcStartX = rightFlatStart * (1 - rightEdgeT) + right * rightEdgeT;
    const capArcStartY = top * (1 - rightEdgeT) + (top + r) * rightEdgeT;

    parts.push(
      `C ${rCtrl1X} ${valleyY} ${rCtrl2X} ${rCtrl2Y} ${capArcStartX} ${capArcStartY}`,
    );
    if (rightEdgeT < 0.999) {
      parts.push(`Q ${right} ${top} ${right} ${top + r}`);
    }
  } else {
    parts.push(
      `C ${cx + VALLEY_CTRL} ${valleyY} ${cx + SHOULDER_CTRL} ${top} ${rawRightShoulder} ${top}`,
    );
    parts.push(`L ${rightFlatStart} ${top}`);
    parts.push(`A ${r} ${r} 0 0 1 ${right} ${top + r}`);
  }

  // Right semicircle down to bottom-right, then bottom edge back to start
  parts.push(`A ${r} ${r} 0 0 1 ${rightFlatStart} ${bottom}`);
  parts.push(`L ${leftFlatEnd} ${bottom}`);
  parts.push("Z");

  return parts.join(" ");
}

interface FloatingNavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

function FloatingNavbar({ activeTab, onSelectTab }: FloatingNavbarProps) {
  const [barWidth, setBarWidth] = useState(() =>
    Math.round(Dimensions.get("window").width * 0.94),
  );
  const activeIndex = useSharedValue(TAB_INDEX[activeTab]);

  useEffect(() => {
    activeIndex.value = withSpring(TAB_INDEX[activeTab], NOTCH_SPRING);
  }, [activeTab, activeIndex]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measuredWidth = Math.round(event.nativeEvent.layout.width);
    if (measuredWidth > 0) {
      setBarWidth((prev) => (prev === measuredWidth ? prev : measuredWidth));
    }
  }, []);

  return (
    <View style={styles.dock}>
      <View style={styles.navbarContainer} onLayout={handleLayout}>
        <NavbarBackground width={barWidth} activeIndex={activeIndex} />
        <View style={styles.navigationRow}>
          {NAV_ITEMS.map((item) => (
            <View key={item.key} style={styles.tabSlot}>
              <NavTabItem
                item={item}
                selected={activeTab === item.key}
                onPress={onSelectTab}
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

interface NavbarBackgroundProps {
  width: number;
  activeIndex: { value: number };
}

const NavbarBackground = memo(function NavbarBackground({
  width,
  activeIndex,
}: NavbarBackgroundProps) {
  const surfaceProps = useAnimatedProps(() => ({
    d: width > 0 ? buildNavbarPath(width, activeIndex.value) : "",
  }));

  const shadowOuterProps = useAnimatedProps(() => ({
    d: width > 0 ? buildNavbarPath(width, activeIndex.value) : "",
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
        <AnimatedPath
          animatedProps={shadowOuterProps}
          fill={COLORS.shadow}
          fillOpacity={0.07}
          transform="translate(0, 4)"
        />
        <AnimatedPath animatedProps={surfaceProps} fill={COLORS.surface} />
      </Svg>
    </View>
  );
});

interface NavTabItemProps {
  item: NavItemConfig;
  selected: boolean;
  onPress: (tab: NavTab) => void;
}

const NavTabItem = memo(function NavTabItem({ item, selected, onPress }: NavTabItemProps) {
  const Icon = item.icon;
  const selection = useSharedValue(selected ? 1 : 0);
  const pressScale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);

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

  const contentAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -21 * selection.value },
      { scale: pressScale.value * (0.96 + 0.04 * selection.value) },
    ],
  }));

  const circleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(selected ? 1 : 0, {
      duration: 180,
      easing: Easing.out(Easing.quad),
    }),
    transform: [
      {
        scale: 0.76 + selection.value * 0.24,
      },
    ],
  }));

  return (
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
          style={[styles.activeCircle, circleAnimatedStyle]}
        />
        <Icon
          size={24}
          color={selected ? COLORS.emerald : COLORS.muted}
          strokeWidth={selected ? 2.3 : 1.95}
        />
        <Text
          style={[
            styles.label,
            selected ? styles.labelActive : styles.labelInactive,
          ]}
        >
          {item.label}
        </Text>
      </Animated.View>
    </Pressable>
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
    flexDirection: "row",
    alignItems: "center",
    overflow: "visible",
    zIndex: 2,
  },
  tabSlot: {
    flex: 1,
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
  labelInactive: {
    fontWeight: "600",
    color: COLORS.muted,
  },
});

export default memo(FloatingNavbar);
