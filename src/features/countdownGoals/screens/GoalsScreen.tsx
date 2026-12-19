import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import {
  CalendarDays,
  Check,
  Flame,
  Pause,
  Play,
  Plus,
  Pointer,
  SquarePen,
  Target,
  Trash2,
} from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";
import { isLateInDay } from "../domain/dates";
import { useGoals } from "../hooks/useGoals";
import { useStreaks } from "../hooks/useStreaks";
import {
  cancelPauseReminder,
  cancelStreakReminder,
  notifyGoalAchieved,
  schedulePauseReminder,
  syncStreakReminder,
} from "../notifications/goalNotifications";
import { CountdownGoal, StreakGoal } from "../types/goal";
import { syncCountdownGoalWidget, syncStreakGoalWidget } from "../../../widgets/goalsWidgetsBridge";

type GoalsMode = "countdown" | "streaks";

interface GoalEditorState {
  mode: GoalsMode;
  countdownGoal: CountdownGoal | null;
  streakGoal: StreakGoal | null;
  name: string;
  days: string;
}

const PAGE_SPRING = { damping: 22, stiffness: 210, mass: 0.8 };
const SEGMENT_PADDING = 4;

export default function GoalsScreen() {
  const [mode, setMode] = useState<GoalsMode>("countdown");
  const [pagerWidth, setPagerWidth] = useState(() => Math.round(Dimensions.get("window").width));
  const [segmentWidth, setSegmentWidth] = useState(0);
  const { goals, loading: goalsLoading, error: goalsError, refresh: refreshGoals, addGoal, pause, resume, remove } = useGoals();
  const { streaks, loading: streaksLoading, error: streaksError, refresh: refreshStreaks, addStreak, editStreak, checkIn, removeStreak } = useStreaks();
  const [editor, setEditor] = useState<GoalEditorState | null>(null);
  const [celebratedIds, setCelebratedIds] = useState<Set<string>>(() => new Set());
  const lateNow = isLateInDay();

  // 0 = countdown, 1 = streaks
  const pageProgress = useSharedValue(0);

  useEffect(() => {
    pageProgress.value = withSpring(mode === "countdown" ? 0 : 1, PAGE_SPRING);
  }, [mode, pageProgress]);

  const selectMode = useCallback((next: GoalsMode) => {
    setMode(next);
  }, []);

  const handlePagerLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0) {
      setPagerWidth((current) => (current === nextWidth ? current : nextWidth));
    }
  }, []);

  const handleSegmentLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0) {
      setSegmentWidth((current) => (current === nextWidth ? current : nextWidth));
    }
  }, []);

  const swipeStartProgress = useSharedValue(0);
  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-18, 18])
        .failOffsetY([-14, 14])
        .onStart(() => {
          swipeStartProgress.value = pageProgress.value;
        })
        .onUpdate((event) => {
          if (pagerWidth <= 0) return;
          const next = swipeStartProgress.value - event.translationX / pagerWidth;
          pageProgress.value = Math.min(1, Math.max(0, next));
        })
        .onEnd((event) => {
          const threshold = 0.35;
          const goStreaks =
            event.velocityX < -420 ||
            (event.velocityX <= 420 && pageProgress.value > (swipeStartProgress.value < 0.5 ? threshold : 1 - threshold));
          const target: GoalsMode = goStreaks ? "streaks" : "countdown";
          pageProgress.value = withSpring(goStreaks ? 1 : 0, PAGE_SPRING);
          runOnJS(selectMode)(target);
        }),
    [pagerWidth, pageProgress, selectMode, swipeStartProgress],
  );

  const pagerTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -pageProgress.value * pagerWidth }],
  }));

  const pillWidth = Math.max(0, (segmentWidth - SEGMENT_PADDING * 2) / 2);
  const segmentPillStyle = useAnimatedStyle(() => ({
    width: pillWidth,
    transform: [{ translateX: pageProgress.value * pillWidth }],
  }));

  // Show not-checked-in streaks first, then checked-in streaks.
  const sortedStreaks = useMemo(() => {
    return [...streaks].sort(
      (a, b) => Number(a.checkedInToday) - Number(b.checkedInToday) || b.createdAt.localeCompare(a.createdAt),
    );
  }, [streaks]);

  useEffect(() => {
    if (!goalsLoading) {
      syncCountdownGoalWidget(goals);
      goals.forEach((goal) => {
        if (goal.status === "completed" && !celebratedIds.has(goal.id)) {
          setCelebratedIds((prev) => new Set(prev).add(goal.id));
          void notifyGoalAchieved(goal);
        }
      });
    }
  }, [goalsLoading, goals, celebratedIds]);

  useEffect(() => {
    if (!streaksLoading) {
      syncStreakGoalWidget(sortedStreaks);
      sortedStreaks.forEach((streak) => {
        void syncStreakReminder(streak);
      });
    }
  }, [streaksLoading, sortedStreaks]);

  const openNew = () => {
    setEditor({ mode, countdownGoal: null, streakGoal: null, name: "", days: "30" });
  };
  const openEditStreak = (goal: StreakGoal) => {
    setEditor({ mode: "streaks", countdownGoal: null, streakGoal: goal, name: goal.name, days: "" });
  };

  const save = async () => {
    if (!editor) return;
    const name = editor.name.trim();
    if (!name || name.length > 15) return;
    if (editor.mode === "countdown") {
      await addGoal(name, Number(editor.days));
    } else {
      if (editor.streakGoal) await editStreak(editor.streakGoal.id, name);
      else await addStreak(name);
    }
    setEditor(null);
  };

  const confirmDeleteCountdown = (goal: CountdownGoal) =>
    Alert.alert("Delete goal?", `“${goal.name}” and its pause history will be deleted.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void cancelPauseReminder(goal.id);
          void remove(goal.id);
        },
      },
    ]);

  const confirmDeleteStreak = (goal: StreakGoal) =>
    Alert.alert("Delete streak?", `“${goal.name}” and its current streak will be deleted.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void cancelStreakReminder(goal.id);
          void removeStreak(goal.id);
        },
      },
    ]);

  const togglePause = (goal: CountdownGoal) => {
    if (goal.status === "paused") {
      void cancelPauseReminder(goal.id);
      void resume(goal);
    } else if (goal.status === "active") {
      void schedulePauseReminder(goal);
      void pause(goal);
    }
  };

  const isEditing = Boolean(editor?.countdownGoal || editor?.streakGoal);
  const canSave = Boolean(
    editor?.name.trim() &&
      (editor.mode === "streaks" ||
        editor.countdownGoal ||
        (Number(editor.days) > 0 && Number(editor.days) <= 36500)),
  );
  const checkedInCount = streaks.filter((s) => s.checkedInToday).length;

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Keep becoming" subtitle="Time moves at your pace." />

      <View className="px-5 pb-3">
        <View
          onLayout={handleSegmentLayout}
          className="relative flex-row rounded-2xl border border-line bg-white"
          style={{ padding: SEGMENT_PADDING }}
        >
          {pillWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  top: SEGMENT_PADDING,
                  bottom: SEGMENT_PADDING,
                  left: SEGMENT_PADDING,
                  borderRadius: 12,
                  backgroundColor: "#203D43",
                },
                segmentPillStyle,
              ]}
            />
          ) : null}
          <Pressable
            onPress={() => selectMode("countdown")}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === "countdown" }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
          >
            <Target size={15} color={mode === "countdown" ? "#CDFF9B" : "#75858A"} />
            <Text className={`text-[12px] font-bold ${mode === "countdown" ? "text-leaf" : "text-muted"}`}>
              Countdown
            </Text>
          </Pressable>
          <Pressable
            onPress={() => selectMode("streaks")}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === "streaks" }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
          >
            <Flame size={15} color={mode === "streaks" ? "#CDFF9B" : "#75858A"} />
            <Text className={`text-[12px] font-bold ${mode === "streaks" ? "text-leaf" : "text-muted"}`}>
              Streaks
            </Text>
          </Pressable>
        </View>
      </View>

      <GestureDetector gesture={swipeGesture}>
        <View className="flex-1 overflow-hidden" onLayout={handlePagerLayout}>
          <Animated.View
            style={[
              { flex: 1, flexDirection: "row", width: pagerWidth * 2 },
              pagerTrackStyle,
            ]}
          >
            {/* Countdown page */}
            <View style={{ width: pagerWidth, flex: 1 }}>
              <View className="px-5 pb-4">
                <View className="flex-row items-center gap-3 rounded-[20px] bg-emerald p-4">
                  <View className="h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
                    <Target size={21} color="#CDFF9B" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-bold text-white">Your challenges</Text>
                    <Text className="mt-0.5 text-[11px] text-white/65">
                      {goals.length} {goals.length === 1 ? "goal" : "goals"} · auto-decrements daily
                    </Text>
                  </View>
                  <Text className="text-[22px] font-extrabold text-leaf">
                    {goals.filter((goal) => goal.status === "active").length}
                  </Text>
                </View>
              </View>

              {goalsLoading ? (
                <View className="flex-1 items-center justify-center">
                  <ActivityIndicator color="#203D43" size="large" />
                </View>
              ) : goalsError ? (
                <View className="flex-1 items-center justify-center px-8">
                  <Text className="text-center text-sm text-muted">{goalsError}</Text>
                  <Pressable className="mt-3 rounded-xl bg-emerald px-4 py-3" onPress={() => void refreshGoals()}>
                    <Text className="text-xs font-bold text-leaf">Try again</Text>
                  </Pressable>
                </View>
              ) : goals.length === 0 ? (
                <View className="flex-1 items-center justify-center px-8 pb-24">
                  <View className="mb-4 h-16 w-16 items-center justify-center rounded-[22px] bg-leaf">
                    <Target size={26} color="#203D43" />
                  </View>
                  <Text className="text-center text-[19px] font-extrabold text-emerald">Choose a direction</Text>
                  <Text className="mt-2 max-w-[270px] text-center text-[13px] leading-5 text-muted">
                    Create a countdown for a challenge you care about. It decrements once per day automatically.
                  </Text>
                </View>
              ) : (
                <ScrollView contentContainerClassName="gap-3.5 px-5 pb-28" showsVerticalScrollIndicator={false}>
                  {goals.map((goal, index) => (
                    <GoalCard
                      key={goal.id}
                      goal={goal}
                      index={index}
                      onTogglePause={() => togglePause(goal)}
                      onDelete={() => confirmDeleteCountdown(goal)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Streaks page */}
            <View style={{ width: pagerWidth, flex: 1 }}>
              <View className="px-5 pb-4">
                <View className="flex-row items-center gap-3 rounded-[20px] bg-emerald p-4">
                  <View className="h-10 w-10 items-center justify-center rounded-2xl bg-white/10">
                    <Flame size={21} color="#CDFF9B" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-bold text-white">Daily streaks</Text>
                    <Text className="mt-0.5 text-[11px] text-white/65">
                      {checkedInCount} of {streaks.length} checked in today
                    </Text>
                  </View>
                  <Text className="text-[22px] font-extrabold text-leaf">{checkedInCount}</Text>
                </View>
              </View>

              {streaksLoading ? (
                <View className="flex-1 items-center justify-center">
                  <ActivityIndicator color="#203D43" size="large" />
                </View>
              ) : streaksError ? (
                <View className="flex-1 items-center justify-center px-8">
                  <Text className="text-center text-sm text-muted">{streaksError}</Text>
                  <Pressable className="mt-3 rounded-xl bg-emerald px-4 py-3" onPress={() => void refreshStreaks()}>
                    <Text className="text-xs font-bold text-leaf">Try again</Text>
                  </Pressable>
                </View>
              ) : sortedStreaks.length === 0 ? (
                <View className="flex-1 items-center justify-center px-8 pb-24">
                  <View className="mb-4 h-16 w-16 items-center justify-center rounded-[22px] bg-leaf">
                    <Flame size={26} color="#203D43" />
                  </View>
                  <Text className="text-center text-[19px] font-extrabold text-emerald">Build a daily streak</Text>
                  <Text className="mt-2 max-w-[270px] text-center text-[13px] leading-5 text-muted">
                    Starts at 0. Tap once a day to grow your streak—miss a day and it resets to 0.
                  </Text>
                </View>
              ) : (
                <ScrollView contentContainerClassName="gap-3.5 px-5 pb-28" showsVerticalScrollIndicator={false}>
                  {sortedStreaks.map((goal, index) => (
                    <StreakCard
                      key={goal.id}
                      goal={goal}
                      index={index}
                      lateNow={lateNow}
                      onEdit={() => openEditStreak(goal)}
                      onCheckIn={() => void checkIn(goal.id)}
                      onDelete={() => confirmDeleteStreak(goal)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Floating + button matching Home screen */}
      <Pressable
        onPress={openNew}
        accessibilityRole="button"
        accessibilityLabel={mode === "countdown" ? "Create a countdown goal" : "Create a streak goal"}
        className="absolute bottom-4 right-5 h-14 w-14 items-center justify-center rounded-2xl bg-emerald shadow-lg active:scale-95"
      >
        <Plus size={24} color="#CDFF9B" strokeWidth={2.5} />
      </Pressable>

      <Modal visible={editor !== null} transparent animationType="fade" onRequestClose={() => setEditor(null)}>
        <KeyboardAvoidingView className="flex-1 items-center justify-center bg-emerald/45 px-6" behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View className="w-full rounded-[26px] border border-line bg-white p-6 shadow-2xl">
            <Text className="text-[21px] font-extrabold text-emerald">
              {editor?.mode === "streaks"
                ? isEditing ? "Edit streak" : "New streak"
                : isEditing ? "Edit goal" : "New countdown"}
            </Text>
            <Text className="mb-5 mt-1 text-[13px] text-muted">
              A short name (1–15 chars) keeps the focus clear.
            </Text>
            <TextInput
              className="rounded-2xl border border-line bg-[#FAFBF9] px-4 py-3.5 text-[15px] text-emerald"
              placeholder={editor?.mode === "streaks" ? "Habit or streak name" : "Goal name"}
              placeholderTextColor="#75858A"
              value={editor?.name ?? ""}
              onChangeText={(name) => setEditor((current) => current ? { ...current, name } : current)}
              maxLength={15}
              autoFocus
            />
            <Text className="mt-1.5 text-right text-[11px] text-muted">{editor?.name.length ?? 0}/15</Text>
            {editor?.mode === "countdown" && !editor.countdownGoal ? (
              <>
                <Text className="mb-2 mt-5 text-[12px] font-bold text-emerald">Duration in days</Text>
                <View className="flex-row items-center gap-3">
                  <TextInput
                    className="w-28 rounded-2xl border border-line bg-[#FAFBF9] px-4 py-3.5 text-[15px] text-emerald"
                    value={editor.days}
                    onChangeText={(days) => setEditor((current) => current ? { ...current, days: days.replace(/[^0-9]/g, "") } : current)}
                    keyboardType="number-pad"
                    maxLength={5}
                  />
                  <Text className="text-[13px] font-semibold text-muted">days</Text>
                </View>
                <Text className="mt-2 text-[11px] leading-4 text-muted">
                  Decrements once per day automatically. Dates follow your local calendar.
                </Text>
              </>
            ) : null}
            {editor?.mode === "streaks" && !editor.streakGoal ? (
              <Text className="mt-4 text-[11px] leading-4 text-muted">
                Starts at 0. Click once per day to add +1. Missing a day resets it to 0.
              </Text>
            ) : null}
            <View className="mt-6 flex-row justify-end gap-2.5">
              <Pressable className="rounded-xl bg-canvas px-4 py-3" onPress={() => setEditor(null)}>
                <Text className="text-[13px] font-bold text-emerald">Cancel</Text>
              </Pressable>
              <Pressable
                className={`rounded-xl px-5 py-3 ${canSave ? "bg-emerald" : "bg-emerald/40"}`}
                onPress={() => void save()}
                disabled={!canSave}
              >
                <Text className="text-[13px] font-bold text-leaf">
                  {editor?.mode === "streaks" ? "Save streak" : "Save goal"}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function GoalCard({ goal, index, onTogglePause, onDelete }: { goal: CountdownGoal; index: number; onTogglePause: () => void; onDelete: () => void }) {
  const ordinal = (key: string) => {
    const [year, month, day] = key.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  };
  const totalDays = Math.max(0, ordinal(goal.endDate) - ordinal(goal.startDate));
  const remaining = goal.status === "paused" ? goal.pausedRemainingDays ?? 0 : goal.remainingDays;
  const progress = goal.status === "completed" ? 100 : totalDays === 0 ? 0 : Math.min(100, Math.max(0, Math.round(((totalDays - remaining) / totalDays) * 100)));
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const pausedDays = goal.pausedSince ? Math.max(0, ordinal(today) - ordinal(goal.pausedSince.slice(0, 10))) : 0;
  const isPaused = goal.status === "paused";
  const isCompleted = goal.status === "completed";

  const cardBg = isPaused ? "#E2D9C5" : isCompleted ? "#A9D29A" : "#93C08C";
  const primaryInk = isPaused ? "#2C261B" : "#152822";
  const secondaryInk = isPaused ? "#5C513F" : "#274137";
  const trackBg = isPaused ? "#F4F0E6" : "#EDF3EA";
  const fillBg = isPaused ? "#7C6A4E" : "#203D43";

  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(240)}>
      <View className="rounded-[28px] px-5 py-5" style={{ backgroundColor: cardBg }}>
        <View className="flex-row items-center justify-between">
          <View className="min-w-0 flex-1 flex-row items-center gap-3 pr-3">
            <Target size={32} color={primaryInk} strokeWidth={2.2} />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-[20px] font-extrabold tracking-tight" style={{ color: primaryInk }}>
                {goal.name}
              </Text>
              <Text className="text-[11px] font-bold uppercase tracking-wider" style={{ color: secondaryInk }}>
                {goal.status}
              </Text>
            </View>
          </View>

          <View className="shrink-0 flex-row items-center gap-4">
            <Pressable
              onPress={onTogglePause}
              disabled={isCompleted}
              accessibilityRole="button"
              accessibilityLabel={isPaused ? `Resume ${goal.name}` : isCompleted ? `${goal.name} completed` : `Pause ${goal.name}`}
              className="min-w-[44px] items-center justify-center active:opacity-70 disabled:opacity-40"
            >
              {isPaused ? (
                <Play size={22} color={primaryInk} strokeWidth={2.2} />
              ) : isCompleted ? (
                <Check size={22} color={primaryInk} strokeWidth={2.4} />
              ) : (
                <Pause size={22} color={primaryInk} strokeWidth={2.2} />
              )}
              <Text className="mt-1 text-[11px] font-bold" style={{ color: primaryInk }}>
                {isPaused ? "resume" : isCompleted ? "done" : "pause"}
              </Text>
            </Pressable>

            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${goal.name}`}
              className="min-w-[44px] items-center justify-center active:opacity-70"
            >
              <Trash2 size={22} color={primaryInk} strokeWidth={2.2} />
              <Text className="mt-1 text-[11px] font-bold" style={{ color: primaryInk }}>
                delete
              </Text>
            </Pressable>
          </View>
        </View>

        <View className="mt-5 flex-row items-end justify-between">
          <View>
            <Text className="text-[22px] font-extrabold leading-6" style={{ color: primaryInk }}>
              {isCompleted ? "Done" : remaining === 0 ? "Today" : `${remaining}`}
            </Text>
            <Text className="mt-0.5 text-[12px] font-medium" style={{ color: secondaryInk }}>
              {isPaused
                ? `Paused for ${pausedDays} ${pausedDays === 1 ? "day" : "days"}`
                : isCompleted
                  ? "Challenge achieved!"
                  : remaining === 0
                    ? "Due today"
                    : "Days to go"}
            </Text>
          </View>
          <View className="mb-0.5 flex-row items-center gap-1.5">
            <CalendarDays size={20} color={primaryInk} strokeWidth={2.1} />
            <Text className="text-[13px] font-extrabold" style={{ color: primaryInk }}>
              {goal.endDate}
            </Text>
          </View>
        </View>

        <View className="mt-3.5 h-[7px] overflow-hidden rounded-full" style={{ backgroundColor: trackBg }}>
          <View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: fillBg }} />
        </View>
      </View>
    </Animated.View>
  );
}

function StreakCard({ goal, index, lateNow, onEdit, onCheckIn, onDelete }: { goal: StreakGoal; index: number; lateNow: boolean; onEdit: () => void; onCheckIn: () => void; onDelete: () => void }) {
  const checked = goal.checkedInToday;
  const showSadWarning = !checked && lateNow;
  const displayCount = String(goal.streak).padStart(2, "0");

  // Warm dusty terracotta before check-in; calm botanical green after check-in.
  const cardBg = checked ? "#82BF7D" : "#C98780";
  const primaryInk = checked ? "#14261E" : "#261514";
  const statusInk = checked ? "#EEF7EA" : "#FBEFED";
  const pillBg = checked ? "#EAF4E6" : "#F7ECEA";
  const boxBorder = checked ? "#14261E" : "#261514";

  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(240)}>
      <View className="rounded-[28px] px-5 pb-4 pt-5" style={{ backgroundColor: cardBg }}>
        <View className="flex-row items-center">
          <View className="min-w-0 flex-1 pr-3">
            <View className="flex-row items-center gap-2.5">
              <Flame size={29} color={primaryInk} strokeWidth={2.2} />
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-[20px] font-extrabold tracking-tight" style={{ color: primaryInk }}>
                  {goal.name}
                </Text>
                <Text className="text-[11px] font-bold uppercase tracking-wider" style={{ color: statusInk }}>
                  {checked ? "checked in" : "waiting today"}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onCheckIn}
              disabled={checked}
              accessibilityRole="button"
              accessibilityLabel={checked ? `${goal.name} done today` : `Tap to check in for ${goal.name}`}
              className="mt-4 flex-row items-center justify-center gap-2 self-start rounded-full px-4 py-2.5 active:scale-95"
              style={{ backgroundColor: pillBg }}
            >
              {checked ? (
                <Check size={16} color={primaryInk} strokeWidth={2.8} />
              ) : (
                <Pointer size={17} color={primaryInk} strokeWidth={2.1} />
              )}
              <Text className="text-[12.5px] font-extrabold" style={{ color: primaryInk }}>
                {checked ? "Done today" : "tap to check in"}
              </Text>
            </Pressable>
          </View>

          <View
            className="mr-3.5 w-[86px] items-center justify-center rounded-[22px] py-3"
            style={{ borderWidth: 1.8, borderColor: boxBorder }}
          >
            <Text className="text-[28px] font-extrabold leading-8 text-white">
              {displayCount}
            </Text>
            <Text className="text-[17px] font-extrabold leading-5 text-white">
              {goal.streak === 1 ? "Day" : "Days"}
            </Text>
          </View>

          <View className="shrink-0 items-center justify-between gap-4">
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${goal.name}`}
              className="h-9 w-9 items-center justify-center rounded-xl active:opacity-70"
            >
              <SquarePen size={22} color={primaryInk} strokeWidth={2.1} />
            </Pressable>

            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${goal.name}`}
              className="h-9 w-9 items-center justify-center rounded-xl active:opacity-70"
            >
              <Trash2 size={22} color={primaryInk} strokeWidth={2.1} />
            </Pressable>
          </View>
        </View>

        <Text className="mt-3.5 text-[11.5px] font-bold" style={{ color: primaryInk }}>
          {checked
            ? "Well done! You're showing up for yourself. 💚"
            : showSadWarning
              ? "😢 Don't forget today! Tap before midnight to keep your streak."
              : "Small steps count. Check in and keep your streak alive! 🔥"}
        </Text>
      </View>
    </Animated.View>
  );
}
