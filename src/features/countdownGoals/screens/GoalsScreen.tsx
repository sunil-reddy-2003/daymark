import { hexToRgba } from "../../../theme/themes";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import {
  ActivityIndicator,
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
  Info,
  Pause,
  Play,
  Plus,
  Pointer,
  SquarePen,
  Target,
  Trash2,
  X,
} from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";
import {
  cancelPauseReminder,
  cancelStreakReminder,
  notifyGoalAchieved,
  schedulePauseReminder,
  syncStreakReminder,
} from "../notifications/goalNotifications";
import { CountdownGoal, StreakGoal } from "../types/goal";
import { syncCountdownGoalWidget, syncStreakGoalWidget } from "../../../widgets/goalsWidgetsBridge";

export type GoalsMode = "goal" | "streaks";

export interface GoalComposerRequest {
  mode: GoalsMode;
  streakGoal?: StreakGoal | null;
}

interface DeleteConfirmState {
  kind: GoalsMode;
  id: string;
  name: string;
}

interface GoalsScreenProps {
  goals: CountdownGoal[];
  goalsLoading: boolean;
  goalsError: string | null;
  refreshGoals: () => Promise<void>;
  pauseGoal: (goal: CountdownGoal) => Promise<void>;
  resumeGoal: (goal: CountdownGoal) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  streaks: StreakGoal[];
  streaksLoading: boolean;
  streaksError: string | null;
  refreshStreaks: () => Promise<void>;
  checkInStreak: (id: string) => Promise<void>;
  removeStreak: (id: string) => Promise<void>;
  composerVisible: boolean;
  onOpenComposer: (request: GoalComposerRequest) => void;
}

const PAGE_SPRING = { damping: 22, stiffness: 210, mass: 0.8 };
const SEGMENT_PADDING = 4;

export default function GoalsScreen({
  goals,
  goalsLoading,
  goalsError,
  refreshGoals,
  pauseGoal,
  resumeGoal,
  removeGoal,
  streaks,
  streaksLoading,
  streaksError,
  refreshStreaks,
  checkInStreak,
  removeStreak,
  composerVisible,
  onOpenComposer,
}: GoalsScreenProps) {
  const theme = useTheme();
  const [mode, setMode] = useState<GoalsMode>("goal");
  const [pagerWidth, setPagerWidth] = useState(() => Math.round(Dimensions.get("window").width));
  const [segmentWidth, setSegmentWidth] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<DeleteConfirmState | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [celebratedIds, setCelebratedIds] = useState<Set<string>>(() => new Set());

  // 0 = goal, 1 = streaks
  const pageProgress = useSharedValue(0);

  useEffect(() => {
    pageProgress.value = withSpring(mode === "goal" ? 0 : 1, PAGE_SPRING);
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
          const target: GoalsMode = goStreaks ? "streaks" : "goal";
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

  const openDeleteGoal = useCallback((goal: CountdownGoal) => {
    setDeleteConfirmText("");
    setDeleteTarget({ kind: "goal", id: goal.id, name: goal.name });
  }, []);

  const openDeleteStreak = useCallback((goal: StreakGoal) => {
    setDeleteConfirmText("");
    setDeleteTarget({ kind: "streaks", id: goal.id, name: goal.name });
  }, []);

  const closeDeleteModal = useCallback(() => {
    setDeleteTarget(null);
    setDeleteConfirmText("");
  }, []);

  const confirmDelete = useCallback(() => {
    if (!deleteTarget || deleteConfirmText !== deleteTarget.name) return;
    if (deleteTarget.kind === "goal") {
      void cancelPauseReminder(deleteTarget.id);
      void removeGoal(deleteTarget.id);
    } else {
      void cancelStreakReminder(deleteTarget.id);
      void removeStreak(deleteTarget.id);
    }
    closeDeleteModal();
  }, [closeDeleteModal, deleteConfirmText, deleteTarget, removeGoal, removeStreak]);

  const togglePause = useCallback(
    (goal: CountdownGoal) => {
      if (goal.status === "paused") {
        void cancelPauseReminder(goal.id);
        void resumeGoal(goal);
      } else if (goal.status === "active") {
        void schedulePauseReminder(goal);
        void pauseGoal(goal);
      }
    },
    [pauseGoal, resumeGoal],
  );

  const checkedInCount = streaks.filter((s) => s.checkedInToday).length;
  const streaksLeftCount = Math.max(0, streaks.length - checkedInCount);
  const activeGoalsCount = goals.filter((goal) => goal.status === "active").length;
  const pausedGoalsCount = goals.filter((goal) => goal.status === "paused").length;

  const goalStatus = useMemo(() => {
    if (goals.length === 0) return null;
    if (pausedGoalsCount > 0 && activeGoalsCount === 0) {
      return { label: "All goals inactive", tone: "warn" as const, showCheck: false };
    }
    if (pausedGoalsCount === 1) {
      return { label: "1 goal inactive", tone: "warn" as const, showCheck: false };
    }
    if (pausedGoalsCount > 1) {
      return { label: `${pausedGoalsCount} goals inactive`, tone: "warn" as const, showCheck: false };
    }
    if (activeGoalsCount > 0) {
      return { label: "All goals active", tone: "good" as const, showCheck: false };
    }
    return { label: "All goals achieved", tone: "good" as const, showCheck: true };
  }, [activeGoalsCount, goals.length, pausedGoalsCount]);

  const streaksStatus = useMemo(() => {
    if (streaks.length === 0) return null;
    if (streaksLeftCount > 0) {
      return { label: `${streaksLeftCount} left today`, tone: "warn" as const, showCheck: false };
    }
    return { label: "All done", tone: "good" as const, showCheck: true };
  }, [streaks.length, streaksLeftCount]);

  const canConfirmDelete = Boolean(deleteTarget && deleteConfirmText === deleteTarget.name);

  return (
    <View className="flex-1" pointerEvents={composerVisible ? "none" : "auto"}>
      <ScreenHeader title="Keep becoming" subtitle="Time moves at your pace." />

      <View className="px-5 pb-3">
        <View
          onLayout={handleSegmentLayout}
          className="relative flex-row rounded-2xl border"
          style={{
            padding: SEGMENT_PADDING,
            backgroundColor: hexToRgba(theme.surface, 0.72),
            borderColor: hexToRgba(theme.surface, 0.95),
          }}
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
                  backgroundColor: theme.charcoal,
                },
                segmentPillStyle,
              ]}
            />
          ) : null}
          <Pressable
            onPress={() => selectMode("goal")}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === "goal" }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
          >
            <Target size={15} color={mode === "goal" ? theme.surface : theme.muted} />
            <Text className="text-[12px] font-bold" style={{ color: mode === "goal" ? theme.surface : theme.muted }}>
              Goal
            </Text>
          </Pressable>
          <Pressable
            onPress={() => selectMode("streaks")}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === "streaks" }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
          >
            <Flame size={15} color={mode === "streaks" ? theme.surface : theme.muted} />
            <Text className="text-[12px] font-bold" style={{ color: mode === "streaks" ? theme.surface : theme.muted }}>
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
            {/* Goal page */}
            <View style={{ width: pagerWidth, flex: 1 }}>
              {goalStatus ? (
                <View className="px-5 pb-3">
                  <StatusPillBar
                    icon={Target}
                    label={goalStatus.label}
                    tone={goalStatus.tone}
                    showCheck={goalStatus.showCheck}
                  />
                </View>
              ) : null}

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
                    Create a goal you care about. It decrements once per day automatically.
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
                      onDelete={() => openDeleteGoal(goal)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Streaks page */}
            <View style={{ width: pagerWidth, flex: 1 }}>
              {streaksStatus ? (
                <View className="px-5 pb-3">
                  <StatusPillBar
                    icon={Flame}
                    label={streaksStatus.label}
                    tone={streaksStatus.tone}
                    showCheck={streaksStatus.showCheck}
                  />
                </View>
              ) : null}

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
                      onEdit={() => onOpenComposer({ mode: "streaks", streakGoal: goal })}
                      onCheckIn={() => void checkInStreak(goal.id)}
                      onDelete={() => openDeleteStreak(goal)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Floating + button above the floating navbar */}
      {!composerVisible ? (
        <Pressable
          onPress={() => onOpenComposer({ mode, streakGoal: null })}
          accessibilityRole="button"
          accessibilityLabel={mode === "goal" ? "Create a goal" : "Create a streak"}
          className="absolute right-5 h-14 w-14 items-center justify-center rounded-2xl active:scale-95"
          style={{
            bottom: 108,
            backgroundColor: theme.charcoal,
            borderWidth: 1,
            borderColor: hexToRgba(theme.surface, 0.35),
            shadowColor: "#121212",
            shadowOpacity: 0.25,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 5 },
            elevation: 6,
          }}
        >
          <Plus size={24} color={theme.surface} strokeWidth={2.5} />
        </Pressable>
      ) : null}

      {/* GitHub-style Delete Confirmation Modal */}
      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <KeyboardAvoidingView
          className="flex-1 items-center justify-center px-5"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            className="w-full rounded-[26px] border p-6"
            style={{
              backgroundColor: theme.surface,
              borderColor: hexToRgba(theme.surface, 0.96),
              elevation: 16,
              shadowColor: "#121212",
              shadowOpacity: 0.25,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
            }}
          >
            <View className="flex-row items-center justify-between gap-3">
              <Text numberOfLines={1} className="min-w-0 flex-1 text-[20px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
                Delete {deleteTarget?.name}
              </Text>
              <Pressable
                onPress={closeDeleteModal}
                accessibilityRole="button"
                accessibilityLabel="Close delete confirmation"
                className="h-9 w-9 shrink-0 items-center justify-center rounded-xl active:opacity-70"
                style={{ backgroundColor: theme.mid }}
              >
                <X size={18} color={theme.charcoal} strokeWidth={2.2} />
              </Pressable>
            </View>

            <Text className="mt-4 text-[13.5px] leading-5" style={{ color: theme.muted }}>
              To confirm, type <Text className="font-extrabold" style={{ color: "#121212" }}>“{deleteTarget?.name}”</Text> in the box below
            </Text>

            <TextInput
              autoFocus
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              placeholder={deleteTarget?.name ?? ""}
              placeholderTextColor={theme.slate}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={15}
              className="mt-3.5 rounded-2xl border px-4 py-3.5 text-[15px] font-semibold"
              style={{ borderColor: theme.mid, backgroundColor: theme.surface, color: "#121212" }}
              accessibilityLabel="Type name to confirm delete"
            />

            <Pressable
              onPress={confirmDelete}
              disabled={!canConfirmDelete}
              accessibilityRole="button"
              accessibilityLabel={deleteTarget?.kind === "goal" ? "delete this goal" : "delete this streak"}
              className="mt-4 w-full items-center justify-center rounded-2xl py-3.5 active:opacity-85"
              style={{
                backgroundColor: canConfirmDelete ? "#121212" : theme.mid,
                borderWidth: 1,
                borderColor: canConfirmDelete ? "#121212" : theme.slate,
              }}
            >
              <Text
                className="text-[14px] font-extrabold"
                style={{ color: canConfirmDelete ? theme.surface : theme.muted }}
              >
                {deleteTarget?.kind === "goal" ? "delete this goal" : "delete this streak"}
              </Text>
            </Pressable>

            <View className="mt-3.5 flex-row items-center gap-1.5">
              <Info size={14} color={theme.muted} strokeWidth={2} />
              <Text className="text-[12px] font-medium" style={{ color: theme.muted }}>
                This action cannot be undone.
              </Text>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function StatusPillBar({
  icon: Icon,
  label,
  tone,
  showCheck = false,
}: {
  icon: typeof Target;
  label: string;
  tone: "good" | "warn";
  showCheck?: boolean;
}) {
  const theme = useTheme();
  const isGood = tone === "good";
  const bg = isGood ? hexToRgba(theme.surface, 0.48) : hexToRgba(theme.charcoal, 0.88);
  const border = isGood ? hexToRgba(theme.surface, 0.85) : hexToRgba(theme.surface, 0.22);
  const ink = isGood ? "#121212" : theme.surface;
  const divider = theme.slate;

  return (
    <View
      className="w-full flex-row items-center rounded-full px-4 py-3"
      style={{
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: border,
      }}
    >
      <Icon size={17} color={ink} strokeWidth={2.2} />
      <View className="mx-3 h-[18px] w-[1px]" style={{ backgroundColor: divider }} />
      <View className="flex-1 flex-row items-center justify-center gap-1.5 pr-5">
        <Text className="text-center text-[13.5px] font-extrabold tracking-tight" style={{ color: ink }}>
          {label}
        </Text>
        {showCheck ? <Check size={15} color={ink} strokeWidth={2.8} /> : null}
      </View>
    </View>
  );
}

function GoalCard({ goal, index, onTogglePause, onDelete }: { goal: CountdownGoal; index: number; onTogglePause: () => void; onDelete: () => void }) {
  const theme = useTheme();
  const ordinal = (key: string) => {
    const [year, month, day] = key.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  };
  const totalDays = Math.max(0, ordinal(goal.endDate) - ordinal(goal.startDate));
  const remaining = goal.status === "paused" ? goal.pausedRemainingDays ?? 0 : goal.remainingDays;
  const elapsedDays = Math.max(0, totalDays - remaining);
  const rawProgress = goal.status === "completed" ? 100 : totalDays === 0 ? 0 : Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
  const barProgress = goal.status === "completed" ? 100 : elapsedDays > 0 ? Math.max(2, rawProgress) : 0;
  const progressLabel = Math.round(rawProgress);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const pausedDays = goal.pausedSince ? Math.max(0, ordinal(today) - ordinal(goal.pausedSince.slice(0, 10))) : 0;
  const isPaused = goal.status === "paused";
  const isCompleted = goal.status === "completed";

  const primaryInk = "#121212";
  const secondaryInk = theme.muted;
  const iconAccent = isPaused ? theme.muted : theme.charcoal;
  const iconBg = isPaused ? hexToRgba(theme.slate, 0.28) : hexToRgba(theme.mid, 0.65);
  const statusColor = isPaused ? theme.muted : isCompleted ? "#121212" : theme.muted;
  const trackBg = hexToRgba(theme.slate, 0.35);
  const fillBg = isPaused ? theme.slate : theme.charcoal;

  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(240)}>
      <View
        className="rounded-[24px] border px-5 py-5"
        style={{
          backgroundColor: hexToRgba(theme.surface, 0.48),
          borderColor: hexToRgba(theme.surface, 0.85),
        }}
      >
        <View className="flex-row items-center justify-between">
          <View className="min-w-0 flex-1 flex-row items-center gap-3 pr-3">
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: iconBg, borderWidth: 1, borderColor: hexToRgba(theme.surface, 0.7) }}>
              <Target size={24} color={iconAccent} strokeWidth={2.2} />
            </View>
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-[19px] font-extrabold tracking-tight" style={{ color: primaryInk }}>
                {goal.name}
              </Text>
              <Text className="text-[11px] font-bold uppercase tracking-wider" style={{ color: statusColor }}>
                {goal.status}
              </Text>
            </View>
          </View>

          <View className="shrink-0 flex-row items-center gap-2">
            <Pressable
              onPress={onTogglePause}
              disabled={isCompleted}
              accessibilityRole="button"
              accessibilityLabel={isPaused ? `Resume ${goal.name}` : isCompleted ? `${goal.name} completed` : `Pause ${goal.name}`}
              style={{ minWidth: 56, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" }}
              className="active:opacity-70 disabled:opacity-40"
            >
              {isPaused ? (
                <Play size={20} color={theme.charcoal} strokeWidth={2.2} />
              ) : isCompleted ? (
                <Check size={20} color={theme.charcoal} strokeWidth={2.4} />
              ) : (
                <Pause size={20} color={theme.charcoal} strokeWidth={2.2} />
              )}
              <Text
                className="mt-1 text-[11px] font-semibold"
                style={{ color: secondaryInk, textAlign: "center", width: "100%" }}
              >
                {isPaused ? "resume" : isCompleted ? "done" : "pause"}
              </Text>
            </Pressable>

            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${goal.name}`}
              style={{ minWidth: 56, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" }}
              className="active:opacity-70"
            >
              <Trash2 size={20} color={theme.muted} strokeWidth={2.1} />
              <Text
                className="mt-1 text-[11px] font-semibold"
                style={{ color: theme.muted, textAlign: "center", width: "100%" }}
              >
                delete
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={{ marginTop: 20, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text className="text-[22px] font-extrabold leading-6" style={{ color: primaryInk }}>
              {isCompleted ? "Done" : remaining === 0 ? "Today" : `${remaining}`}
            </Text>
            <Text className="mt-0.5 text-[12px] font-medium" style={{ color: secondaryInk }}>
              {isPaused
                ? `Paused for ${pausedDays} ${pausedDays === 1 ? "day" : "days"}`
                : isCompleted
                  ? "Goal achieved!"
                  : remaining === 0
                    ? "Due today"
                    : "Days to go"}
            </Text>
            <View style={{ marginTop: 14, height: 15, justifyContent: "center" }}>
              <View style={{ height: 7, overflow: "hidden", borderRadius: 999, backgroundColor: trackBg }}>
                <View style={{ height: "100%", borderRadius: 999, width: `${barProgress}%`, backgroundColor: fillBg }} />
              </View>
            </View>
          </View>

          <View style={{ minWidth: 108, alignItems: "flex-start" }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
              <CalendarDays size={18} color={secondaryInk} strokeWidth={2} style={{ marginRight: 6 }} />
              <Text className="text-[12.5px] font-bold" style={{ color: primaryInk }}>
                {goal.endDate}
              </Text>
            </View>
            <View style={{ width: "100%", height: 16, justifyContent: "center" }}>
              <Text
                style={{
                  width: "100%",
                  fontSize: 11.5,
                  lineHeight: 16,
                  fontWeight: "700",
                  color: primaryInk,
                  textAlign: "left",
                }}
              >
                {progressLabel}% completed
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

function StreakCard({ goal, index, onEdit, onCheckIn, onDelete }: { goal: StreakGoal; index: number; onEdit: () => void; onCheckIn: () => void; onDelete: () => void }) {
  const theme = useTheme();
  const checked = goal.checkedInToday;
  const displayCount = String(goal.streak).padStart(2, "0");

  const primaryInk = "#121212";
  // Red and green strictly reserved for the status dots in StreakCard.
  const statusDot = checked ? "#2E9E5B" : "#D94B43";
  const statusText = checked ? "Checked In" : "Check In";
  const flameBg = checked ? hexToRgba(theme.mid, 0.72) : hexToRgba(theme.slate, 0.28);
  const pillBg = checked ? theme.charcoal : theme.mid;
  const pillInk = checked ? theme.surface : "#121212";
  const counterBg = checked ? hexToRgba(theme.mid, 0.45) : hexToRgba(theme.surface, 0.65);
  const counterBorder = checked ? theme.muted : theme.slate;

  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(240)}>
      <View
        className="rounded-[24px] border px-5 py-5"
        style={{
          backgroundColor: hexToRgba(theme.surface, 0.48),
          borderColor: hexToRgba(theme.surface, 0.85),
        }}
      >
        <View className="flex-row items-center">
          <View className="min-w-0 flex-1 pr-3">
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: flameBg, borderWidth: 1, borderColor: hexToRgba(theme.surface, 0.7) }}>
                <Flame size={23} color={theme.charcoal} strokeWidth={2.2} />
              </View>
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-[19px] font-extrabold tracking-tight" style={{ color: primaryInk }}>
                  {goal.name}
                </Text>
                <View className="mt-0.5 flex-row items-center gap-1.5">
                  <Text className="text-[12px] font-bold" style={{ color: theme.muted }}>
                    {statusText}
                  </Text>
                  <View className="h-2 w-2 rounded-full" style={{ backgroundColor: statusDot }} />
                </View>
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
                <Check size={16} color={pillInk} strokeWidth={2.8} />
              ) : (
                <Pointer size={17} color={pillInk} strokeWidth={2.1} />
              )}
              <Text className="text-[12.5px] font-extrabold" style={{ color: pillInk }}>
                {checked ? "Done today" : "tap to check in"}
              </Text>
            </Pressable>
          </View>

          <View
            className="mr-3 w-[80px] items-center justify-center rounded-[20px] py-3"
            style={{ backgroundColor: counterBg, borderWidth: 1.5, borderColor: counterBorder }}
          >
            <Text className="text-[26px] font-extrabold leading-8" style={{ color: "#121212" }}>
              {displayCount}
            </Text>
            <Text className="text-[13px] font-bold leading-4" style={{ color: theme.muted }}>
              {goal.streak === 1 ? "Day" : "Days"}
            </Text>
          </View>

          <View className="shrink-0 items-center justify-between gap-3">
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${goal.name}`}
              className="h-9 w-9 items-center justify-center rounded-xl active:opacity-70"
            >
              <SquarePen size={20} color={theme.muted} strokeWidth={2.1} />
            </Pressable>

            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${goal.name}`}
              className="h-9 w-9 items-center justify-center rounded-xl active:opacity-70"
            >
              <Trash2 size={20} color={theme.muted} strokeWidth={2.1} />
            </Pressable>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}
