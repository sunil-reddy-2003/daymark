import { hexToRgba } from "../../../theme/themes";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { Modal, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

const CALENDAR_BODY_HEIGHT = 298;
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  return d;
}

function buildCalendarWeeks(month: Date): (number | null)[][] {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const totalDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: 42 }, () => null);
  for (let day = 1; day <= totalDays; day += 1) {
    cells[firstDay + day - 1] = day;
  }
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < 42; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

interface DobCalendarModalProps {
  visible: boolean;
  value: string;
  onSelect: (dateKey: string) => void;
  onClose: () => void;
}

export default function DobCalendarModal({
  visible,
  value,
  onSelect,
  onClose,
}: DobCalendarModalProps) {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <DobCalendarContent value={value} onSelect={onSelect} onClose={onClose} />
    </Modal>
  );
}

function DobCalendarContent({
  value,
  onSelect,
  onClose,
}: {
  value: string;
  onSelect: (dateKey: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const maxYear = today.getFullYear();

  const initialDate = parseDateKey(value) ?? today;
  const todayKey = toDateKey(today);
  const [calendarView, setCalendarView] = useState<"days" | "months" | "years">("days");
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1),
  );
  const [yearPageStart, setYearPageStart] = useState(() =>
    Math.max(1900, Math.min(maxYear - 11, initialDate.getFullYear() - 4)),
  );

  const calendarReveal = useSharedValue(0);
  const calendarSwipeX = useSharedValue(0);
  const calendarSwipeTriggered = useSharedValue(false);

  useEffect(() => {
    calendarReveal.set(
      withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [calendarReveal]);

  const calendarCardStyle = useAnimatedStyle(() => ({
    opacity: calendarReveal.value,
    transform: [
      { translateY: (1 - calendarReveal.value) * 18 },
      { scale: 0.92 + calendarReveal.value * 0.08 },
    ],
  }));

  const shiftMonth = useCallback(
    (delta: number) => {
      setCalendarMonth((month) => {
        const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
        if (next.getFullYear() < 1900) return month;
        if (next.getFullYear() > maxYear || (next.getFullYear() === maxYear && next.getMonth() > today.getMonth())) {
          return month;
        }
        return next;
      });
    },
    [maxYear, today],
  );

  const handleStep = useCallback(
    (delta: number) => {
      if (calendarView === "years") {
        setYearPageStart((y) => {
          const next = y + delta * 12;
          if (next < 1900) return 1900;
          if (next > maxYear) return Math.max(1900, maxYear - 11);
          return next;
        });
      } else if (calendarView === "months") {
        setCalendarMonth((m) => {
          const nextYear = m.getFullYear() + delta;
          if (nextYear < 1900 || nextYear > maxYear) return m;
          return new Date(nextYear, m.getMonth(), 1);
        });
      } else {
        shiftMonth(delta);
      }
    },
    [calendarView, maxYear, shiftMonth],
  );

  const handleHeaderPress = () => {
    if (calendarView === "days") {
      setYearPageStart(Math.max(1900, Math.min(maxYear - 11, calendarMonth.getFullYear() - 4)));
      setCalendarView("years");
    } else if (calendarView === "months") {
      setYearPageStart(Math.max(1900, Math.min(maxYear - 11, calendarMonth.getFullYear() - 4)));
      setCalendarView("years");
    } else {
      setCalendarView("days");
    }
  };

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-12, 12])
        .onBegin(() => {
          calendarSwipeTriggered.set(false);
        })
        .onUpdate((event) => {
          calendarSwipeX.set(Math.max(-90, Math.min(90, event.translationX * 0.55)));
        })
        .onEnd((event) => {
          const isQuickFlick = Math.abs(event.velocityX) > 260;
          const isDrag = Math.abs(event.translationX) > 40;
          if (isQuickFlick || isDrag) {
            calendarSwipeTriggered.set(true);
            const delta = (isQuickFlick ? event.velocityX : event.translationX) < 0 ? 1 : -1;
            calendarSwipeX.set(delta > 0 ? 64 : -64);
            calendarSwipeX.set(withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 }));
            runOnJS(handleStep)(delta);
          } else {
            calendarSwipeX.set(withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 }));
          }
        })
        .onFinalize(() => {
          if (!calendarSwipeTriggered.get()) {
            calendarSwipeX.set(withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 }));
          }
        }),
    [calendarSwipeTriggered, calendarSwipeX, handleStep],
  );

  const gridStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: calendarSwipeX.value }],
    opacity: 1 - Math.min(0.25, Math.abs(calendarSwipeX.value) / 220),
  }));

  const selectedDate = parseDateKey(value);
  const selectedKey = selectedDate ? toDateKey(selectedDate) : "";
  const calendarWeeks = useMemo(() => buildCalendarWeeks(calendarMonth), [calendarMonth]);

  return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View
          className="flex-1 justify-center px-5"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
        >
          <Pressable
            className="absolute inset-0"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close calendar"
          />
          <GestureDetector gesture={swipeGesture}>
            <Animated.View style={calendarCardStyle}>
              <View
                className="overflow-hidden rounded-[26px] border p-5"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: hexToRgba(theme.surface, 0.96),
                  shadowColor: "#121212",
                  shadowOpacity: 0.25,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 12,
                }}
              >
                <View className="mb-4 flex-row items-center justify-between">
                  <Pressable
                    className="h-10 w-10 items-center justify-center active:opacity-60"
                    onPress={() => handleStep(-1)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      calendarView === "years"
                        ? "Previous years"
                        : calendarView === "months"
                          ? "Previous year"
                          : "Previous month"
                    }
                  >
                    <ChevronLeft size={22} color={theme.charcoal} strokeWidth={2.5} />
                  </Pressable>
                  <Pressable
                    onPress={handleHeaderPress}
                    accessibilityRole="button"
                    accessibilityLabel="Select year and month"
                    className="items-center px-3 py-1 active:opacity-60"
                  >
                    <Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>
                      {calendarView === "years"
                        ? `${yearPageStart} – ${yearPageStart + 11}`
                        : calendarView === "months"
                          ? String(calendarMonth.getFullYear())
                          : calendarMonth.toLocaleDateString("en-IN", {
                              month: "long",
                              year: "numeric",
                            })}
                    </Text>
                    <Text className="mt-0.5 text-[10px]" style={{ color: theme.muted }}>
                      {calendarView === "years"
                        ? "Swipe or tap a year"
                        : calendarView === "months"
                          ? "Tap a month"
                          : "Tap month–year to pick year"}
                    </Text>
                  </Pressable>
                  <Pressable
                    className="h-10 w-10 items-center justify-center active:opacity-60"
                    onPress={() => handleStep(1)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      calendarView === "years"
                        ? "Next years"
                        : calendarView === "months"
                          ? "Next year"
                          : "Next month"
                    }
                  >
                    <ChevronRight size={22} color={theme.charcoal} strokeWidth={2.5} />
                  </Pressable>
                </View>

                <View style={{ height: CALENDAR_BODY_HEIGHT, justifyContent: "center" }}>
                  {calendarView === "years" ? (
                    <Animated.View style={gridStyle}>
                      {[0, 3, 6, 9].map((rowStart) => (
                        <View key={`year-row-${rowStart}`} className="flex-row">
                          {[0, 1, 2].map((offset) => {
                            const year = yearPageStart + rowStart + offset;
                            const isFutureYear = year > maxYear;
                            const isSelectedYear =
                              selectedDate?.getFullYear() === year ||
                              (!selectedDate && year === calendarMonth.getFullYear());
                            return (
                              <Pressable
                                key={year}
                                disabled={isFutureYear}
                                onPress={() => {
                                  const nextMonth =
                                    year === maxYear && calendarMonth.getMonth() > today.getMonth()
                                      ? today.getMonth()
                                      : calendarMonth.getMonth();
                                  setCalendarMonth(new Date(year, nextMonth, 1));
                                  setCalendarView("months");
                                }}
                                style={{
                                  flex: 1,
                                  height: 64,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  opacity: isFutureYear ? 0.35 : 1,
                                }}
                                className="active:opacity-70"
                              >
                                <View
                                  className="min-w-[78px] items-center justify-center rounded-2xl px-3 py-2.5"
                                  style={
                                    isSelectedYear ? { backgroundColor: theme.charcoal } : undefined
                                  }
                                >
                                  <Text
                                    className="text-[16px] font-bold"
                                    style={{ color: isSelectedYear ? theme.surface : "#121212" }}
                                  >
                                    {year}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </Animated.View>
                  ) : calendarView === "months" ? (
                    <Animated.View style={gridStyle}>
                      {[0, 3, 6, 9].map((rowStart) => (
                        <View key={`month-row-${rowStart}`} className="flex-row">
                          {[0, 1, 2].map((offset) => {
                            const monthIndex = rowStart + offset;
                            const isFutureMonth =
                              calendarMonth.getFullYear() === maxYear &&
                              monthIndex > today.getMonth();
                            const isSelectedMonth =
                              selectedDate?.getFullYear() === calendarMonth.getFullYear() &&
                              selectedDate?.getMonth() === monthIndex;
                            return (
                              <Pressable
                                key={MONTH_LABELS[monthIndex]}
                                disabled={isFutureMonth}
                                onPress={() => {
                                  setCalendarMonth(
                                    new Date(calendarMonth.getFullYear(), monthIndex, 1),
                                  );
                                  setCalendarView("days");
                                }}
                                style={{
                                  flex: 1,
                                  height: 64,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  opacity: isFutureMonth ? 0.35 : 1,
                                }}
                                className="active:opacity-70"
                              >
                                <View
                                  className="min-w-[78px] items-center justify-center rounded-2xl px-3 py-2.5"
                                  style={
                                    isSelectedMonth ? { backgroundColor: theme.charcoal } : undefined
                                  }
                                >
                                  <Text
                                    className="text-[16px] font-bold"
                                    style={{ color: isSelectedMonth ? theme.surface : "#121212" }}
                                  >
                                    {MONTH_LABELS[monthIndex]}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </Animated.View>
                  ) : (
                    <Animated.View style={gridStyle}>
                      <View className="mb-1 flex-row">
                        {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                          <Text
                            key={`${day}-${index}`}
                            className="py-2 text-center text-[10px] font-bold"
                            style={{ flex: 1, color: index === 0 ? "#B24C43" : theme.muted }}
                          >
                            {day}
                          </Text>
                        ))}
                      </View>
                      {calendarWeeks.map((week, weekIndex) => (
                        <View key={`week-${weekIndex}`} className="flex-row">
                          {week.map((day, dayIndex) => {
                            if (day === null) {
                              return (
                                <View
                                  key={`blank-${weekIndex}-${dayIndex}`}
                                  style={{ flex: 1, height: 44 }}
                                />
                              );
                            }
                            const date = new Date(
                              calendarMonth.getFullYear(),
                              calendarMonth.getMonth(),
                              day,
                            );
                            const key = toDateKey(date);
                            const isFuture = date > today;
                            const isToday = key === todayKey;
                            const isSelected = key === selectedKey;
                            const isSunday = dayIndex === 0;
                            return (
                              <Pressable
                                key={key}
                                disabled={isFuture}
                                style={{
                                  flex: 1,
                                  height: 44,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  opacity: isFuture ? 0.3 : 1,
                                }}
                                onPress={() => {
                                  onSelect(key);
                                  onClose();
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={key}
                              >
                                <View
                                  className="h-9 w-9 items-center justify-center rounded-full"
                                  style={{
                                    backgroundColor: isSelected
                                      ? theme.charcoal
                                      : isToday
                                        ? theme.mid
                                        : "transparent",
                                  }}
                                >
                                  <Text
                                    className="text-[13px] font-semibold"
                                    style={{
                                      color: isSelected
                                        ? theme.surface
                                        : isSunday
                                          ? "#B24C43"
                                          : "#121212",
                                    }}
                                  >
                                    {day}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </Animated.View>
                  )}
                </View>

                <View className="mt-4 flex-row justify-between">
                  {value ? (
                    <Pressable
                      className="rounded-xl px-4 py-3"
                      style={{ backgroundColor: theme.mid }}
                      onPress={() => {
                        onSelect("");
                        onClose();
                      }}
                    >
                      <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>
                        Clear
                      </Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <Pressable
                    className="rounded-xl px-5 py-3"
                    style={{ backgroundColor: theme.charcoal }}
                    onPress={onClose}
                  >
                    <Text className="text-[12px] font-bold" style={{ color: theme.surface }}>
                      Done
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
  );
}
