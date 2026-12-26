import React, { useEffect, useMemo, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import Svg, { Line, Path, Rect } from "react-native-svg";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { hexToRgba } from "../../../theme/themes";
import { useTheme } from "../../../theme/useTheme";

interface CalendarLeafDateStripProps {
  selectedDate: Date;
  todayKey: string;
  onSelectDate: (date: Date) => void;
  onStepDay: (delta: number) => void;
  onOpenCalendar: () => void;
}

const DAY_OFFSETS = [-2, -1, 0, 1, 2] as const;

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function shortWeekday(date: Date): string {
  return WEEKDAY_LABELS[date.getDay()];
}

function dayDiff(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

interface LeafProps {
  date: Date;
  isSelected: boolean;
  isToday: boolean;
  isPast: boolean;
  onPress: () => void;
}

function CalendarLeaf({ date, isSelected, isToday, isPast, onPress }: LeafProps) {
  const theme = useTheme();
  const width = isSelected ? 56 : 45;
  const height = isSelected ? 66 : 53;
  const ringW = isSelected ? 4.5 : 3.6;
  const ringH = isSelected ? 10 : 8;
  const ringTop = 1;
  const ringRx = ringW / 2;
  const stroke = isSelected ? 2.6 : 2.1;
  const bodyTop = isSelected ? 6 : 5;
  const bodyH = height - bodyTop - stroke / 2;
  const bodyW = width - stroke;
  const bodyX = stroke / 2;
  const radius = isSelected ? 7.5 : 6;
  const headerBandH = isSelected ? 11 : 9;
  const ringLeftX = width * 0.25 - ringW / 2;
  const ringRightX = width * 0.75 - ringW / 2;

  const colors = useMemo(() => {
    if (isToday) {
      return {
        stroke: theme.ink,
        bandFill: hexToRgba(theme.mid, 0.88),
        bodyFill: theme.ink,
        ringFill: theme.ink,
        weekday: hexToRgba(theme.surface, 0.88),
        day: theme.surface,
      };
    }
    if (isSelected) {
      return {
        stroke: theme.charcoal,
        bandFill: hexToRgba(theme.mid, 0.88),
        bodyFill: hexToRgba(theme.surface, 0.94),
        ringFill: theme.charcoal,
        weekday: theme.muted,
        day: theme.ink,
      };
    }
    return {
      stroke: hexToRgba(theme.charcoal, isPast ? 0.56 : 0.76),
      bandFill: hexToRgba(theme.mid, 0.88),
      bodyFill: hexToRgba(theme.surface, isPast ? 0.44 : 0.6),
      ringFill: hexToRgba(theme.charcoal, isPast ? 0.56 : 0.76),
      weekday: theme.muted,
      day: theme.ink,
    };
  }, [isPast, isSelected, isToday, theme]);

  const dayNumber = String(date.getDate()).padStart(2, "0");
  const weekdayLabel = shortWeekday(date);
  const contentTop = bodyTop + headerBandH;
  const contentHeight = bodyH - headerBandH;

  const bandPath = [
    `M ${bodyX + radius} ${bodyTop}`,
    `H ${bodyX + bodyW - radius}`,
    `A ${radius} ${radius} 0 0 1 ${bodyX + bodyW} ${bodyTop + radius}`,
    `V ${bodyTop + headerBandH}`,
    `H ${bodyX}`,
    `V ${bodyTop + radius}`,
    `A ${radius} ${radius} 0 0 1 ${bodyX + radius} ${bodyTop}`,
    "Z",
  ].join(" ");
  const bodyPath = [
    `M ${bodyX} ${bodyTop + headerBandH}`,
    `H ${bodyX + bodyW}`,
    `V ${bodyTop + bodyH - radius}`,
    `A ${radius} ${radius} 0 0 1 ${bodyX + bodyW - radius} ${bodyTop + bodyH}`,
    `H ${bodyX + radius}`,
    `A ${radius} ${radius} 0 0 1 ${bodyX} ${bodyTop + bodyH - radius}`,
    "Z",
  ].join(" ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${isToday ? ", today" : ""}`}
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      className="items-center justify-center active:opacity-75"
      style={{
        width,
        height,
        marginBottom: isSelected ? 2 : 0,
      }}
    >
      <Svg width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }}>
        {/* Separate non-overlapping fills avoid double-alpha seams on translucent leaves */}
        <Path d={bandPath} fill={colors.bandFill} />
        <Path d={bodyPath} fill={colors.bodyFill} />
        {/* Divider below header band */}
        <Line
          x1={bodyX}
          y1={bodyTop + headerBandH}
          x2={bodyX + bodyW}
          y2={bodyTop + headerBandH}
          stroke={colors.stroke}
          strokeWidth={isSelected ? 1.8 : 1.5}
        />
        {/* Outer frame border */}
        <Rect
          x={bodyX}
          y={bodyTop}
          width={bodyW}
          height={bodyH}
          rx={radius}
          ry={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={stroke}
        />
        {/* Binding rings */}
        <Rect x={ringLeftX} y={ringTop} width={ringW} height={ringH} rx={ringRx} ry={ringRx} fill={colors.ringFill} />
        <Rect x={ringRightX} y={ringTop} width={ringW} height={ringH} rx={ringRx} ry={ringRx} fill={colors.ringFill} />
      </Svg>

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: contentTop,
          left: stroke,
          right: stroke,
          height: contentHeight,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            width: "100%",
            textAlign: "center",
            fontSize: isSelected ? 10.5 : 8.5,
            fontWeight: "600",
            color: colors.weekday,
            lineHeight: isSelected ? 12 : 10,
            includeFontPadding: false,
          }}
        >
          {weekdayLabel}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            width: "100%",
            textAlign: "center",
            fontSize: isSelected ? 21 : 16.5,
            fontWeight: "800",
            color: colors.day,
            lineHeight: isSelected ? 24 : 19,
            marginTop: isSelected ? 1 : 0.5,
            includeFontPadding: false,
          }}
        >
          {dayNumber}
        </Text>
      </View>
    </Pressable>
  );
}

export default function CalendarLeafDateStrip({
  selectedDate,
  todayKey,
  onSelectDate,
  onStepDay,
  onOpenCalendar,
}: CalendarLeafDateStripProps) {
  const theme = useTheme();
  const prevDateRef = useRef<Date>(selectedDate);
  const stripShiftX = useSharedValue(0);

  useEffect(() => {
    const delta = dayDiff(prevDateRef.current, selectedDate);
    prevDateRef.current = selectedDate;
    if (delta === 0) return;
    stripShiftX.value = delta > 0 ? 18 : -18;
    stripShiftX.value = withSpring(0, { damping: 24, stiffness: 280, mass: 0.72 });
  }, [selectedDate, stripShiftX]);

  const stripAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: stripShiftX.value }],
  }));

  const dates = useMemo(
    () => DAY_OFFSETS.map((offset) => addDays(selectedDate, offset)),
    [selectedDate],
  );

  return (
    <View className="flex-row items-center justify-between px-3 pb-3 pt-0.5">
      <Pressable
        onPress={() => onStepDay(-1)}
        accessibilityRole="button"
        accessibilityLabel="Previous day"
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
        className="h-11 w-8 items-center justify-center active:opacity-55"
      >
        <ChevronLeft size={24} color={theme.ink} strokeWidth={3.1} />
      </Pressable>

      <View className="flex-1 overflow-hidden">
        <Animated.View
          className="flex-row items-center justify-evenly px-0.5"
          style={stripAnimStyle}
        >
          {dates.map((date, index) => {
            const offset = DAY_OFFSETS[index];
            const key = toDateKey(date);
            const isSelected = offset === 0;
            const isToday = key === todayKey;
            const isPast = key < todayKey;
            return (
              <CalendarLeaf
                key={key}
                date={date}
                isSelected={isSelected}
                isToday={isToday}
                isPast={isPast}
                onPress={() => {
                  if (isSelected) onOpenCalendar();
                  else onSelectDate(date);
                }}
              />
            );
          })}
        </Animated.View>
      </View>

      <Pressable
        onPress={() => onStepDay(1)}
        accessibilityRole="button"
        accessibilityLabel="Next day"
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
        className="h-11 w-8 items-center justify-center active:opacity-55"
      >
        <ChevronRight size={24} color={theme.ink} strokeWidth={3.1} />
      </Pressable>
    </View>
  );
}
