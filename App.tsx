import "./global.css";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { CircleUserRound, Info } from "lucide-react-native";
import DailyTasksScreen from "./src/features/dailyTasks/screens/DailyTasksScreen";
import CommonTasksScreen from "./src/features/commonTasks/screens/CommonTasksScreen";
import GoalsScreen, { GoalComposerRequest } from "./src/features/countdownGoals/screens/GoalsScreen";
import DiaryScreen from "./src/features/diary/screens/DiaryScreen";
import FloatingNavbar, { NavTab } from "./src/components/FloatingNavbar";
import ScreenGradientBackground from "./src/components/ScreenGradientBackground";
import ScreenHeader from "./src/components/ScreenHeader";
import { syncHomeNotesWidget } from "./src/widgets/homeNotesWidgetBridge";
import { useCommonTasks } from "./src/features/commonTasks/hooks/useCommonTasks";
import { CommonTask } from "./src/features/commonTasks/types/commonTask";
import { useGoals } from "./src/features/countdownGoals/hooks/useGoals";
import { useStreaks } from "./src/features/countdownGoals/hooks/useStreaks";
import { StreakGoal } from "./src/features/countdownGoals/types/goal";

export default function App() {
  const [tab, setTab] = useState<NavTab>("home");
  const [homeComposerOpen, setHomeComposerOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [editingTask, setEditingTask] = useState<CommonTask | null>(null);
  const inputRef = useRef<TextInputInstance | null>(null);
  const wasComposerOpen = useRef(false);
  const { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, reorderTasks } = useCommonTasks();

  const [dailyComposer, setDailyComposer] = useState<{ isEditing: boolean } | null>(null);
  const [dailyDraft, setDailyDraft] = useState("");
  const dailyInputRef = useRef<TextInputInstance | null>(null);
  const dailySaveRef = useRef<((title: string) => Promise<void>) | null>(null);
  const wasDailyComposerOpen = useRef(false);

  const [goalComposer, setGoalComposer] = useState<{ mode: "goal" | "streaks"; streakGoal: StreakGoal | null } | null>(null);
  const [goalNameDraft, setGoalNameDraft] = useState("");
  const [goalDaysDraft, setGoalDaysDraft] = useState("");
  const goalInputRef = useRef<TextInputInstance | null>(null);
  const wasGoalComposerOpen = useRef(false);
  const {
    goals,
    loading: goalsLoading,
    error: goalsError,
    refresh: refreshGoals,
    addGoal,
    pause: pauseGoal,
    resume: resumeGoal,
    remove: removeGoal,
  } = useGoals();
  const {
    streaks,
    loading: streaksLoading,
    error: streaksError,
    refresh: refreshStreaks,
    addStreak,
    editStreak,
    checkIn: checkInStreak,
    removeStreak,
  } = useStreaks();

  useEffect(() => {
    if (homeComposerOpen) {
      wasComposerOpen.current = true;
      const focusRequest = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(focusRequest);
    }
    if (wasComposerOpen.current) {
      setNoteDraft("");
      setEditingTask(null);
      Keyboard.dismiss();
      wasComposerOpen.current = false;
    }
  }, [homeComposerOpen]);

  useEffect(() => {
    if (goalComposer) {
      wasGoalComposerOpen.current = true;
      const focusRequest = setTimeout(() => goalInputRef.current?.focus(), 80);
      return () => clearTimeout(focusRequest);
    }
    if (wasGoalComposerOpen.current) {
      setGoalNameDraft("");
      setGoalDaysDraft("");
      Keyboard.dismiss();
      wasGoalComposerOpen.current = false;
    }
  }, [goalComposer]);

  useEffect(() => {
    if (dailyComposer) {
      wasDailyComposerOpen.current = true;
      const focusRequest = setTimeout(() => dailyInputRef.current?.focus(), 80);
      return () => clearTimeout(focusRequest);
    }
    if (wasDailyComposerOpen.current) {
      setDailyDraft("");
      dailySaveRef.current = null;
      Keyboard.dismiss();
      wasDailyComposerOpen.current = false;
    }
  }, [dailyComposer]);

  const closeComposer = useCallback(() => setHomeComposerOpen(false), []);
  const closeDailyComposer = useCallback(() => setDailyComposer(null), []);
  const openDailyComposer = useCallback(
    (initialTitle: string, isEditing: boolean, onSave: (title: string) => Promise<void>) => {
      dailySaveRef.current = onSave;
      setDailyDraft(initialTitle);
      setDailyComposer({ isEditing });
    },
    [],
  );
  const closeGoalComposer = useCallback(() => setGoalComposer(null), []);
  const openGoalComposer = useCallback((request: GoalComposerRequest) => {
    setGoalNameDraft(request.streakGoal?.name ?? "");
    setGoalDaysDraft("");
    setGoalComposer({ mode: request.mode, streakGoal: request.streakGoal ?? null });
  }, []);
  const handleSelectTab = useCallback((nextTab: NavTab) => {
    closeComposer();
    closeDailyComposer();
    closeGoalComposer();
    setTab(nextTab);
  }, [closeComposer, closeDailyComposer, closeGoalComposer]);
  const openNewNote = useCallback(() => {
    setNoteDraft("");
    setEditingTask(null);
    setHomeComposerOpen(true);
  }, []);
  const editNote = useCallback((task: CommonTask) => {
    setEditingTask(task);
    setNoteDraft(task.title);
    setHomeComposerOpen(true);
  }, []);

  useEffect(() => {
    if (!loading) {
      syncHomeNotesWidget(tasks);
    }
  }, [loading, tasks]);

  useEffect(() => {
    const handleWidgetUrl = (url: string | null | undefined) => {
      if (!url) return;
      if (url.startsWith("daymark://goals")) {
        setTab("goals");
        return;
      }
      if (!url.startsWith("daymark://home")) return;
      setTab("home");
      if (url.includes("compose=1")) {
        openNewNote();
      }
    };
    void Linking.getInitialURL().then(handleWidgetUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => handleWidgetUrl(url));
    return () => subscription.remove();
  }, [openNewNote]);
  const saveNote = async () => {
    const title = noteDraft.trim();
    if (!title) return;
    const saved = editingTask ? await updateTask(editingTask.id, title) : await addTask(title);
    if (saved) closeComposer();
  };

  const saveDailyTask = async () => {
    const title = dailyDraft.trim();
    if (!title || !dailySaveRef.current) return;
    await dailySaveRef.current(title);
    closeDailyComposer();
  };

  const canSaveGoalComposer = Boolean(
    goalComposer &&
      goalNameDraft.trim().length > 0 &&
      (goalComposer.mode === "streaks" ||
        (Number(goalDaysDraft) > 0 && Number(goalDaysDraft) <= 36500)),
  );

  const saveGoalComposer = async () => {
    if (!goalComposer || !canSaveGoalComposer) return;
    const name = goalNameDraft.trim();
    if (goalComposer.mode === "goal") {
      await addGoal(name, Number(goalDaysDraft));
    } else if (goalComposer.streakGoal) {
      await editStreak(goalComposer.streakGoal.id, name);
    } else {
      await addStreak(name);
    }
    closeGoalComposer();
  };

  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#ebf1ed" }}>
    <ScreenGradientBackground />
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top", "left", "right", "bottom"]}>
      <View className="flex-1">
        <Animated.View
          key={tab}
          entering={FadeIn.duration(220)}
          exiting={FadeOut.duration(110)}
          style={{ flex: 1 }}
        >
          {tab === "tasks" ? <DailyTasksScreen composerVisible={dailyComposer !== null} onOpenComposer={openDailyComposer} /> : tab === "goals" ? <GoalsScreen
            goals={goals}
            goalsLoading={goalsLoading}
            goalsError={goalsError}
            refreshGoals={refreshGoals}
            pauseGoal={pauseGoal}
            resumeGoal={resumeGoal}
            removeGoal={removeGoal}
            streaks={streaks}
            streaksLoading={streaksLoading}
            streaksError={streaksError}
            refreshStreaks={refreshStreaks}
            checkInStreak={checkInStreak}
            removeStreak={removeStreak}
            composerVisible={goalComposer !== null}
            onOpenComposer={openGoalComposer}
          /> : tab === "home" ? <CommonTasksScreen tasks={tasks} loading={loading} error={error} refresh={refresh} toggleTask={toggleTask} deleteTask={deleteTask} reorderTasks={reorderTasks} composerVisible={homeComposerOpen} onAddNote={openNewNote} onEditNote={editNote} /> : tab === "diary" ? <DiaryScreen /> : <UserScreen />}
        </Animated.View>
        <FloatingNavbar activeTab={tab} onSelectTab={handleSelectTab} />
        {dailyComposer && tab === "tasks" ? <View className="absolute inset-0 z-50" style={{ elevation: 50 }} pointerEvents="box-none">
          <Pressable className="absolute inset-0" style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }} onPress={closeDailyComposer} accessibilityRole="button" accessibilityLabel="Dismiss task composer" />
          <KeyboardAvoidingView className="absolute left-0 right-0" style={{ bottom: 0 }} behavior={Platform.OS === "ios" ? "position" : undefined} keyboardVerticalOffset={0}>
            <View className="flex-row items-center gap-2.5 px-5 pb-3 pt-3" style={{ backgroundColor: "#ebf1ed", borderTopWidth: 1, borderTopColor: "rgba(235, 241, 237, 0.95)" }} pointerEvents="auto">
              <TextInput
                ref={dailyInputRef}
                autoFocus
                className="min-h-[48px] flex-1 rounded-2xl px-4 py-3 text-[14px]"
                style={{ backgroundColor: "#b9cabe", color: "#121212" }}
                placeholder="Write a task..."
                placeholderTextColor="#50605a"
                value={dailyDraft}
                onChangeText={setDailyDraft}
                maxLength={160}
                returnKeyType="done"
                onSubmitEditing={() => void saveDailyTask()}
                accessibilityLabel={dailyComposer.isEditing ? "Edit task" : "New task"}
              />
              <Pressable onPress={() => void saveDailyTask()} disabled={!dailyDraft.trim()} accessibilityRole="button" accessibilityLabel="Save task" className="px-2 py-3 active:opacity-70">
                <Text className="text-[13px] font-bold" style={{ color: dailyDraft.trim() ? "#121212" : "#81938a" }}>Save</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View> : null}
        {homeComposerOpen && tab === "home" ? <View className="absolute inset-0 z-50" style={{ elevation: 50 }} pointerEvents="box-none">
          <Pressable className="absolute inset-0" style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }} onPress={closeComposer} accessibilityRole="button" accessibilityLabel="Dismiss note composer" />
          <KeyboardAvoidingView className="absolute left-0 right-0" style={{ bottom: 0 }} behavior={Platform.OS === "ios" ? "position" : undefined} keyboardVerticalOffset={0}>
            <View className="flex-row items-center gap-2.5 px-5 pb-3 pt-3" style={{ backgroundColor: "#ebf1ed", borderTopWidth: 1, borderTopColor: "rgba(235, 241, 237, 0.95)" }} pointerEvents="auto">
              <TextInput
                ref={inputRef}
                autoFocus
                className="min-h-[48px] flex-1 rounded-2xl px-4 py-3 text-[14px]"
                style={{ backgroundColor: "#b9cabe", color: "#121212" }}
                placeholder="Write a note..."
                placeholderTextColor="#50605a"
                value={noteDraft}
                onChangeText={setNoteDraft}
                maxLength={160}
                returnKeyType="done"
                onSubmitEditing={() => void saveNote()}
                accessibilityLabel={editingTask ? "Edit note" : "New note"}
              />
              <Pressable onPress={() => void saveNote()} disabled={!noteDraft.trim()} accessibilityRole="button" accessibilityLabel="Save note" className="px-2 py-3 active:opacity-70">
                <Text className="text-[13px] font-bold" style={{ color: noteDraft.trim() ? "#121212" : "#81938a" }}>Save</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View> : null}
        {goalComposer && tab === "goals" ? <View className="absolute inset-0 z-50" style={{ elevation: 50 }} pointerEvents="box-none">
          <Pressable
            className="absolute inset-0"
            style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
            onPress={closeGoalComposer}
            accessibilityRole="button"
            accessibilityLabel={goalComposer.mode === "goal" ? "Dismiss goal composer" : "Dismiss streak composer"}
          />
          <KeyboardAvoidingView className="absolute left-0 right-0" style={{ bottom: 0 }} behavior={Platform.OS === "ios" ? "position" : undefined} keyboardVerticalOffset={0}>
            <View className="rounded-t-[26px] px-5 pb-5 pt-5" style={{ backgroundColor: "#ebf1ed", borderTopWidth: 1, borderTopColor: "rgba(235, 241, 237, 0.95)" }} pointerEvents="auto">
              <Text className="text-[20px] font-extrabold tracking-tight" style={{ color: "#121212" }}>
                {goalComposer.mode === "goal"
                  ? "Create a goal"
                  : goalComposer.streakGoal
                    ? "Edit streak"
                    : "Create a streak"}
              </Text>
              <TextInput
                ref={goalInputRef}
                autoFocus
                className="mt-3.5 min-h-[48px] rounded-2xl px-4 py-3 text-[15px]"
                style={{ backgroundColor: "#b9cabe", color: "#121212" }}
                placeholder={goalComposer.mode === "goal" ? "What do you want to achieve?" : "What habit do you want to build?"}
                placeholderTextColor="#50605a"
                value={goalNameDraft}
                onChangeText={setGoalNameDraft}
                maxLength={15}
                returnKeyType={goalComposer.mode === "goal" ? "next" : "done"}
                onSubmitEditing={() => {
                  if (goalComposer.mode === "streaks") void saveGoalComposer();
                }}
                accessibilityLabel={goalComposer.mode === "goal" ? "Goal name" : "Streak name"}
              />
              <Text className="mt-1.5 text-right text-[11px] font-semibold" style={{ color: "#50605a" }}>
                {goalNameDraft.length}/15
              </Text>

              {goalComposer.mode === "goal" ? (
                <>
                  <View className="mt-2.5 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2.5">
                      <TextInput
                        className="min-h-[44px] w-[96px] rounded-2xl px-4 py-2.5 text-center text-[14px] font-semibold"
                        style={{ backgroundColor: "#b9cabe", color: "#121212" }}
                        placeholder="duration"
                        placeholderTextColor="#50605a"
                        value={goalDaysDraft}
                        onChangeText={(value) => setGoalDaysDraft(value.replace(/[^0-9]/g, ""))}
                        keyboardType="number-pad"
                        maxLength={5}
                        accessibilityLabel="Duration in days"
                      />
                      <Text className="text-[14px] font-bold" style={{ color: "#121212" }}>days</Text>
                    </View>
                    <Pressable
                      onPress={() => void saveGoalComposer()}
                      disabled={!canSaveGoalComposer}
                      accessibilityRole="button"
                      accessibilityLabel="save goal"
                      className="min-h-[44px] items-center justify-center rounded-2xl px-5 py-2.5 active:opacity-80"
                      style={{ backgroundColor: canSaveGoalComposer ? "#2d2e2b" : "#b9cabe" }}
                    >
                      <Text className="text-[13px] font-extrabold" style={{ color: canSaveGoalComposer ? "#ebf1ed" : "#50605a" }}>
                        save goal
                      </Text>
                    </Pressable>
                  </View>
                  <View className="mt-3.5 flex-row items-center gap-1.5">
                    <Info size={14} color="#50605a" strokeWidth={2} />
                    <Text className="text-[12px] font-medium" style={{ color: "#50605a" }}>
                      decrements once per day automatically
                    </Text>
                  </View>
                </>
              ) : (
                <View className="mt-2.5 flex-row items-center justify-end">
                  <Pressable
                    onPress={() => void saveGoalComposer()}
                    disabled={!canSaveGoalComposer}
                    accessibilityRole="button"
                    accessibilityLabel="save streak"
                    className="min-h-[44px] items-center justify-center rounded-2xl px-5 py-2.5 active:opacity-80"
                    style={{ backgroundColor: canSaveGoalComposer ? "#2d2e2b" : "#b9cabe" }}
                  >
                    <Text className="text-[13px] font-extrabold" style={{ color: canSaveGoalComposer ? "#ebf1ed" : "#50605a" }}>
                      save streak
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </View> : null}
      </View>
    </SafeAreaView>
  </GestureHandlerRootView>;
}

function UserScreen() {
  return <View className="flex-1">
    <ScreenHeader title="Your space" subtitle="Profile and preferences." />
    <View className="flex-1 items-center justify-center px-8 pb-16">
      <View
        className="mb-5 h-16 w-16 items-center justify-center rounded-[22px]"
        style={{
          backgroundColor: "rgba(235, 241, 237, 0.48)",
          borderWidth: 1,
          borderColor: "rgba(235, 241, 237, 0.85)",
        }}
      >
        <CircleUserRound size={27} color="#2d2e2b" />
      </View>
      <Text className="text-[26px] font-extrabold tracking-tight" style={{ color: "#121212" }}>Your space</Text>
      <Text className="mt-2 text-center text-sm leading-5" style={{ color: "#2d2e2b" }}>Profile and preferences will live here.</Text>
    </View>
  </View>;
}
