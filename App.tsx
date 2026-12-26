import "./global.css";
import React, { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Keyboard, Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { CheckCircle2, Info } from "lucide-react-native";
import DailyTasksScreen from "./src/features/dailyTasks/screens/DailyTasksScreen";
import RepeatScheduleSection from "./src/features/dailyTasks/components/RepeatScheduleSection";
import { TaskRepeatRule } from "./src/features/dailyTasks/types/task";
import CommonTasksScreen from "./src/features/commonTasks/screens/CommonTasksScreen";
import GoalsScreen, { GoalComposerRequest } from "./src/features/countdownGoals/screens/GoalsScreen";
import DiaryScreen from "./src/features/diary/screens/DiaryScreen";
import UserScreen from "./src/features/user/screens/UserScreen";
import { AuthProvider, useAuth } from "./src/features/user/context/AuthContext";
import { useTheme } from "./src/theme/useTheme";
import FloatingNavbar, { NavTab } from "./src/components/FloatingNavbar";
import ScreenGradientBackground from "./src/components/ScreenGradientBackground";
import { syncHomeNotesWidget } from "./src/widgets/homeNotesWidgetBridge";
import { syncDailyTasksWidget } from "./src/widgets/dailyTasksWidgetBridge";
import {
  consumePendingWidgetStreakCheckIns,
  consumePendingWidgetTaskActions,
  syncIndividualGoalsNative,
  syncIndividualStreaksNative,
  syncWidgetThemeNative,
} from "./src/widgets/individualGoalWidgetsBridge";
import {
  createCommonTask,
  deleteCommonTask,
  listCommonTasks,
  toggleCommonTask,
  updateCommonTask,
} from "./src/features/commonTasks/data/commonTasks";
import {
  createDailyTask,
  deleteDailyTask,
  listDailyTasksSync,
  toggleDailyTask,
  updateDailyTask,
} from "./src/features/dailyTasks/data/dailyTasks";
import { useCommonTasks } from "./src/features/commonTasks/hooks/useCommonTasks";
import { CommonTask } from "./src/features/commonTasks/types/commonTask";
import { useGoals } from "./src/features/countdownGoals/hooks/useGoals";
import { useStreaks } from "./src/features/countdownGoals/hooks/useStreaks";
import { StreakGoal } from "./src/features/countdownGoals/types/goal";

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

function AppShell() {
  const { accountVersion } = useAuth();
  const theme = useTheme();
  const [tab, setTab] = useState<NavTab>("home");
  const [mountedTabs, setMountedTabs] = useState<Set<NavTab>>(() => new Set(["home"]));
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [homeToast, setHomeToast] = useState<string | null>(null);
  const homeToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showHomeToast = useCallback((message: string) => {
    if (homeToastTimerRef.current) clearTimeout(homeToastTimerRef.current);
    setHomeToast(message);
    homeToastTimerRef.current = setTimeout(() => {
      setHomeToast(null);
      homeToastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (homeToastTimerRef.current) clearTimeout(homeToastTimerRef.current);
    };
  }, []);
  const userBackHandlerRef = useRef<(() => boolean) | null>(null);
  const registerUserBackHandler = useCallback((handler: (() => boolean) | null) => {
    userBackHandlerRef.current = handler;
  }, []);
  const userResetHandlerRef = useRef<(() => void) | null>(null);
  const registerUserResetHandler = useCallback((handler: (() => void) | null) => {
    userResetHandlerRef.current = handler;
  }, []);
  const tasksResetHandlerRef = useRef<(() => void) | null>(null);
  const registerTasksResetHandler = useCallback((handler: (() => void) | null) => {
    tasksResetHandlerRef.current = handler;
  }, []);
  const tasksWidgetActionsRef = useRef<{
    refresh: () => void;
    openNewTodayTask: () => void;
    editTodayTask: (id: string) => void;
  } | null>(null);
  const registerTasksWidgetActions = useCallback(
    (
      actions: {
        refresh: () => void;
        openNewTodayTask: () => void;
        editTodayTask: (id: string) => void;
      } | null,
    ) => {
      tasksWidgetActionsRef.current = actions;
    },
    [],
  );

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  const [homeComposerOpen, setHomeComposerOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [editingTask, setEditingTask] = useState<CommonTask | null>(null);
  const inputRef = useRef<TextInputInstance | null>(null);
  const wasComposerOpen = useRef(false);
  const { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, reorderTasks } = useCommonTasks();

  const [dailyComposer, setDailyComposer] = useState<{ isEditing: boolean } | null>(null);
  const [dailyDraft, setDailyDraft] = useState("");
  const [dailyRepeatDraft, setDailyRepeatDraft] = useState<TaskRepeatRule>(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return { frequency: "none", startDate: key, endDate: key, weekdays: [] };
  });
  const [dailyRepeatError, setDailyRepeatError] = useState<string | null>(null);
  const dailyInputRef = useRef<TextInputInstance | null>(null);
  const dailySaveRef = useRef<((title: string, repeatRule: TaskRepeatRule | null) => Promise<void>) | null>(null);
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
      const focusFrame = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(focusFrame);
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
      const focusFrame = requestAnimationFrame(() => goalInputRef.current?.focus());
      return () => cancelAnimationFrame(focusFrame);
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
      const focusFrame = requestAnimationFrame(() => dailyInputRef.current?.focus());
      return () => cancelAnimationFrame(focusFrame);
    }
    if (wasDailyComposerOpen.current) {
      setDailyDraft("");
      setDailyRepeatError(null);
      dailySaveRef.current = null;
      Keyboard.dismiss();
      wasDailyComposerOpen.current = false;
    }
  }, [dailyComposer]);

  const closeComposer = useCallback(() => setHomeComposerOpen(false), []);
  const closeDailyComposer = useCallback(() => setDailyComposer(null), []);
  const openDailyComposer = useCallback(
    (
      initialTitle: string,
      isEditing: boolean,
      initialDate: string,
      initialRepeatRule: TaskRepeatRule | null,
      onSave: (title: string, repeatRule: TaskRepeatRule | null) => Promise<void>,
    ) => {
      dailySaveRef.current = onSave;
      setDailyDraft(initialTitle);
      setDailyRepeatDraft(
        initialRepeatRule
          ? { ...initialRepeatRule, weekdays: [...initialRepeatRule.weekdays] }
          : { frequency: "none", startDate: initialDate, endDate: initialDate, weekdays: [] },
      );
      setDailyRepeatError(null);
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
    if (nextTab === "user" && tab === "user") {
      userResetHandlerRef.current?.();
      return;
    }
    if (nextTab === "tasks" && tab === "tasks") {
      tasksResetHandlerRef.current?.();
      return;
    }
    setMountedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
    setTab(nextTab);
  }, [closeComposer, closeDailyComposer, closeGoalComposer, tab]);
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
    void refresh();
    void refreshGoals();
    void refreshStreaks();
  }, [accountVersion, refresh, refreshGoals, refreshStreaks]);

  const [widgetReconciled, setWidgetReconciled] = useState(false);

  useEffect(() => {
    syncWidgetThemeNative(theme);
  }, [theme]);

  useEffect(() => {
    if (!loading && widgetReconciled) {
      syncHomeNotesWidget(tasks);
    }
  }, [loading, tasks, widgetReconciled]);

  useEffect(() => {
    if (!goalsLoading && widgetReconciled) {
      syncIndividualGoalsNative(goals);
    }
  }, [goals, goalsLoading, widgetReconciled]);

  useEffect(() => {
    if (!streaksLoading && widgetReconciled) {
      syncIndividualStreaksNative(streaks);
    }
  }, [streaks, streaksLoading, widgetReconciled]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (dailyComposer && tab === "tasks") {
        closeDailyComposer();
        return true;
      }
      if (homeComposerOpen && tab === "home") {
        closeComposer();
        return true;
      }
      if (goalComposer && tab === "goals") {
        closeGoalComposer();
        return true;
      }
      if (tab === "user" && userBackHandlerRef.current?.()) {
        return true;
      }
      if (tab !== "home") {
        handleSelectTab("home");
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [closeComposer, closeDailyComposer, closeGoalComposer, dailyComposer, goalComposer, handleSelectTab, homeComposerOpen, tab]);

  useEffect(() => {
    const syncPendingFromWidgets = async () => {
      const checkInIds = await consumePendingWidgetStreakCheckIns();
      for (const id of checkInIds) {
        await checkInStreak(id);
      }

      const taskActions = await consumePendingWidgetTaskActions();
      if (taskActions.length > 0) {
        const tempToRealId = new Map<string, string>();
        let touchedCommon = false;
        let touchedDaily = false;
        const now = new Date();
        const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

        for (const action of taskActions) {
          const actionDate = action.date || fallbackDate;
          const resolvedId = action.id ? (tempToRealId.get(action.id) ?? action.id) : "";

          if (action.kind === "common") {
            touchedCommon = true;
            if (action.type === "add" && action.title) {
              const created = await createCommonTask(action.title);
              if (action.tempId) tempToRealId.set(action.tempId, created.id);
            } else if (action.type === "edit" && resolvedId && action.title) {
              await updateCommonTask(resolvedId, action.title);
            } else if (action.type === "complete" && resolvedId) {
              const existing = (await listCommonTasks()).find((item) => item.id === resolvedId);
              if (existing && !existing.completed) {
                await toggleCommonTask(resolvedId);
              }
            } else if (action.type === "delete" && resolvedId) {
              await deleteCommonTask(resolvedId);
            }
          } else {
            touchedDaily = true;
            if (action.type === "add" && action.title) {
              const created = await createDailyTask(actionDate, action.title, null);
              if (action.tempId && created) tempToRealId.set(action.tempId, created.id);
            } else if (action.type === "edit" && resolvedId && action.title) {
              await updateDailyTask(resolvedId, actionDate, action.title);
            } else if (action.type === "complete" && resolvedId) {
              const existing = listDailyTasksSync(actionDate).find((item) => item.id === resolvedId);
              if (existing && !existing.completed) {
                await toggleDailyTask(resolvedId, actionDate);
              }
            } else if (action.type === "delete" && resolvedId) {
              await deleteDailyTask(resolvedId, actionDate);
            }
          }
        }

        if (touchedCommon) {
          await refresh();
          syncHomeNotesWidget(await listCommonTasks());
        }
        if (touchedDaily) {
          syncDailyTasksWidget(listDailyTasksSync(fallbackDate));
          tasksWidgetActionsRef.current?.refresh();
        }
      }
      setWidgetReconciled(true);
    };

    void syncPendingFromWidgets();
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void syncPendingFromWidgets();
      }
    });
    return () => sub.remove();
  }, [checkInStreak, refresh]);

  useEffect(() => {
    const handleWidgetUrl = (url: string | null | undefined) => {
      if (!url) return;
      if (url.startsWith("dailio://goals")) {
        handleSelectTab("goals");
        return;
      }
      if (url.startsWith("dailio://tasks")) {
        handleSelectTab("tasks");
        if (url.includes("compose=1")) {
          requestAnimationFrame(() => tasksWidgetActionsRef.current?.openNewTodayTask());
        } else {
          const match = /[?&]edit=([^&]+)/.exec(url);
          if (match?.[1]) {
            const editId = decodeURIComponent(match[1]);
            requestAnimationFrame(() => tasksWidgetActionsRef.current?.editTodayTask(editId));
          }
        }
        return;
      }
      if (!url.startsWith("dailio://home")) return;
      handleSelectTab("home");
      if (url.includes("compose=1")) {
        openNewNote();
      } else {
        const match = /[?&]edit=([^&]+)/.exec(url);
        if (match?.[1]) {
          const editId = decodeURIComponent(match[1]);
          const found = tasks.find((item) => item.id === editId);
          if (found) editNote(found);
        }
      }
    };
    void Linking.getInitialURL().then(handleWidgetUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => handleWidgetUrl(url));
    return () => subscription.remove();
  }, [editNote, handleSelectTab, openNewNote, tasks]);
  const saveNote = async () => {
    const title = noteDraft.trim();
    if (!title) return;
    const saved = editingTask ? await updateTask(editingTask.id, title) : await addTask(title);
    if (saved) closeComposer();
  };

  const getDailyRepeatValidationError = (rule: TaskRepeatRule): string | null => {
    if (rule.frequency === "none") return null;
    if (rule.endDate < rule.startDate) return "End date cannot be earlier than start date.";
    if (rule.frequency === "custom" && rule.weekdays.length === 0) {
      return "Select at least one weekday.";
    }
    return null;
  };

  const saveDailyTask = async () => {
    const title = dailyDraft.trim();
    if (!title || !dailySaveRef.current) return;
    const repeatErr = getDailyRepeatValidationError(dailyRepeatDraft);
    if (repeatErr) {
      setDailyRepeatError(repeatErr);
      return;
    }
    const ruleToSave = dailyRepeatDraft.frequency === "none" ? null : dailyRepeatDraft;
    await dailySaveRef.current(title, ruleToSave);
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

  const hideNavbar = Boolean(
    keyboardVisible ||
      (dailyComposer && tab === "tasks") ||
      (homeComposerOpen && tab === "home") ||
      (goalComposer && tab === "goals"),
  );

  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.surface }}>
    <ScreenGradientBackground />
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top", "left", "right", "bottom"]}>
      <View className="flex-1">
        <View className="relative flex-1">
          {mountedTabs.has("tasks") ? (
            <TabLayer active={tab === "tasks"}>
              <DailyTasksScreen
                key={`tasks-${accountVersion}`}
                composerVisible={dailyComposer !== null}
                onOpenComposer={openDailyComposer}
                onRegisterResetHandler={registerTasksResetHandler}
                onRegisterWidgetActions={registerTasksWidgetActions}
              />
            </TabLayer>
          ) : null}
          {mountedTabs.has("goals") ? (
            <TabLayer active={tab === "goals"}>
              <GoalsScreen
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
              />
            </TabLayer>
          ) : null}
          {mountedTabs.has("home") ? (
            <TabLayer active={tab === "home"}>
              <CommonTasksScreen tasks={tasks} loading={loading} error={error} refresh={refresh} toggleTask={toggleTask} deleteTask={deleteTask} reorderTasks={reorderTasks} composerVisible={homeComposerOpen} onAddNote={openNewNote} onEditNote={editNote} />
            </TabLayer>
          ) : null}
          {mountedTabs.has("diary") ? (
            <TabLayer active={tab === "diary"}>
              <DiaryScreen />
            </TabLayer>
          ) : null}
          {mountedTabs.has("user") ? (
            <TabLayer active={tab === "user"}>
              <UserScreen
                active={tab === "user"}
                statsRefreshKey={accountVersion + tasks.length + goals.length + streaks.length}
                onAuthNavigateHome={(message) => {
                  handleSelectTab("home");
                  if (message) showHomeToast(message);
                }}
                onRegisterBackHandler={registerUserBackHandler}
                onRegisterResetHandler={registerUserResetHandler}
              />
            </TabLayer>
          ) : null}
        </View>
        <View
          pointerEvents={hideNavbar ? "none" : "box-none"}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 20,
            opacity: hideNavbar ? 0 : 1,
          }}
        >
          <FloatingNavbar activeTab={tab} onSelectTab={handleSelectTab} />
        </View>
        {dailyComposer && tab === "tasks" ? (
          <ComposerOverlay onDismiss={closeDailyComposer} dismissLabel="Dismiss task composer">
            <View className="rounded-t-[24px] px-5 pb-4 pt-3.5" style={{ backgroundColor: theme.surface }} pointerEvents="auto">
              <View className="flex-row items-center gap-2.5">
                <TextInput
                  ref={dailyInputRef}
                  autoFocus
                  className="min-h-[48px] flex-1 rounded-2xl px-4 py-3 text-[14px]"
                  style={{ backgroundColor: theme.mid, color: theme.ink }}
                  placeholder="Write a task..."
                  placeholderTextColor={theme.muted}
                  value={dailyDraft}
                  onChangeText={setDailyDraft}
                  maxLength={160}
                  returnKeyType="done"
                  onSubmitEditing={() => void saveDailyTask()}
                  accessibilityLabel={dailyComposer.isEditing ? "Edit task" : "New task"}
                />
                <Pressable onPress={() => void saveDailyTask()} disabled={!dailyDraft.trim()} accessibilityRole="button" accessibilityLabel="Save task" className="px-2 py-3 active:opacity-70">
                  <Text className="text-[13px] font-bold" style={{ color: dailyDraft.trim() ? theme.ink : theme.slate }}>Save</Text>
                </Pressable>
              </View>
              <RepeatScheduleSection
                value={dailyRepeatDraft}
                onChange={(next) => {
                  setDailyRepeatDraft(next);
                  setDailyRepeatError(getDailyRepeatValidationError(next));
                }}
                validationError={dailyRepeatError}
              />
            </View>
          </ComposerOverlay>
        ) : null}
        {homeComposerOpen && tab === "home" ? (
          <ComposerOverlay onDismiss={closeComposer} dismissLabel="Dismiss note composer">
            <View className="flex-row items-center gap-2.5 px-5 pb-3 pt-3" style={{ backgroundColor: theme.surface }} pointerEvents="auto">
              <TextInput
                ref={inputRef}
                autoFocus
                className="min-h-[48px] flex-1 rounded-2xl px-4 py-3 text-[14px]"
                style={{ backgroundColor: theme.mid, color: theme.ink }}
                placeholder="Write a note..."
                placeholderTextColor={theme.muted}
                value={noteDraft}
                onChangeText={setNoteDraft}
                maxLength={160}
                returnKeyType="done"
                onSubmitEditing={() => void saveNote()}
                accessibilityLabel={editingTask ? "Edit note" : "New note"}
              />
              <Pressable onPress={() => void saveNote()} disabled={!noteDraft.trim()} accessibilityRole="button" accessibilityLabel="Save note" className="px-2 py-3 active:opacity-70">
                <Text className="text-[13px] font-bold" style={{ color: noteDraft.trim() ? theme.ink : theme.slate }}>Save</Text>
              </Pressable>
            </View>
          </ComposerOverlay>
        ) : null}
        {goalComposer && tab === "goals" ? (
          <ComposerOverlay
            onDismiss={closeGoalComposer}
            dismissLabel={goalComposer.mode === "goal" ? "Dismiss goal composer" : "Dismiss streak composer"}
          >
            <View className="rounded-t-[26px] px-5 pb-5 pt-5" style={{ backgroundColor: theme.surface }} pointerEvents="auto">
              <Text className="text-[20px] font-extrabold tracking-tight" style={{ color: theme.ink }}>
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
                style={{ backgroundColor: theme.mid, color: theme.ink }}
                placeholder={goalComposer.mode === "goal" ? "What do you want to achieve?" : "What habit do you want to build?"}
                placeholderTextColor={theme.muted}
                value={goalNameDraft}
                onChangeText={setGoalNameDraft}
                maxLength={15}
                returnKeyType={goalComposer.mode === "goal" ? "next" : "done"}
                onSubmitEditing={() => {
                  if (goalComposer.mode === "streaks") void saveGoalComposer();
                }}
                accessibilityLabel={goalComposer.mode === "goal" ? "Goal name" : "Streak name"}
              />
              <Text className="mt-1.5 text-right text-[11px] font-semibold" style={{ color: theme.muted }}>
                {goalNameDraft.length}/15
              </Text>

              {goalComposer.mode === "goal" ? (
                <>
                  <View className="mt-2.5 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2.5">
                      <TextInput
                        className="min-h-[44px] w-[96px] rounded-2xl px-4 py-2.5 text-center text-[14px] font-semibold"
                        style={{ backgroundColor: theme.mid, color: theme.ink }}
                        placeholder="duration"
                        placeholderTextColor={theme.muted}
                        value={goalDaysDraft}
                        onChangeText={(value) => setGoalDaysDraft(value.replace(/[^0-9]/g, ""))}
                        keyboardType="number-pad"
                        maxLength={5}
                        accessibilityLabel="Duration in days"
                      />
                      <Text className="text-[14px] font-bold" style={{ color: theme.ink }}>days</Text>
                    </View>
                    <Pressable
                      onPress={() => void saveGoalComposer()}
                      disabled={!canSaveGoalComposer}
                      accessibilityRole="button"
                      accessibilityLabel="save goal"
                      className="min-h-[44px] items-center justify-center rounded-2xl px-5 py-2.5 active:opacity-80"
                      style={{ backgroundColor: canSaveGoalComposer ? theme.charcoal : theme.mid }}
                    >
                      <Text className="text-[13px] font-extrabold" style={{ color: canSaveGoalComposer ? theme.surface : theme.muted }}>
                        save goal
                      </Text>
                    </Pressable>
                  </View>
                  <View className="mt-3.5 flex-row items-center gap-1.5">
                    <Info size={14} color={theme.muted} strokeWidth={2} />
                    <Text className="text-[12px] font-medium" style={{ color: theme.muted }}>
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
                    style={{ backgroundColor: canSaveGoalComposer ? theme.charcoal : theme.mid }}
                  >
                    <Text className="text-[13px] font-extrabold" style={{ color: canSaveGoalComposer ? theme.surface : theme.muted }}>
                      save streak
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </ComposerOverlay>
        ) : null}
        {homeToast && tab === "home" ? (
          <View
            pointerEvents="none"
            className="absolute left-5 right-5 flex-row items-center gap-2.5 rounded-2xl px-4 py-3.5"
            style={{
              bottom: 108,
              zIndex: 30,
              backgroundColor: theme.charcoal,
              shadowColor: "#121212",
              shadowOpacity: 0.2,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 6,
            }}
          >
            <CheckCircle2 size={17} color={theme.mid} strokeWidth={2.4} />
            <Text className="flex-1 text-[13px] font-semibold" style={{ color: theme.surface }}>
              {homeToast}
            </Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  </GestureHandlerRootView>;
}

function ComposerOverlay({
  onDismiss,
  dismissLabel,
  children,
}: {
  onDismiss: () => void;
  dismissLabel: string;
  children: React.ReactNode;
}) {
  const progress = useSharedValue(0);
  const keyboardOffset = useSharedValue(0);
  const overlayRef = useRef<ComponentRef<typeof View> | null>(null);
  const keyboardTopYRef = useRef<number | null>(null);
  const keyboardDurationRef = useRef<number>(140);
  const rafRef = useRef<number | null>(null);
  const recomputeRef = useRef<((fallbackHeight?: number) => void) | null>(null);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 150,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const recomputeKeyboardOffset = (fallbackHeight = 0) => {
      const keyboardTopY = keyboardTopYRef.current;
      const duration = keyboardDurationRef.current;
      const applyOffset = (offset: number) => {
        const clamped = Math.max(0, offset);
        keyboardOffset.value = withTiming(clamped, {
          duration: clamped === 0 ? 80 : duration,
          easing: Easing.out(Easing.cubic),
        });
      };

      if (keyboardTopY === null) {
        applyOffset(0);
        return;
      }

      if (overlayRef.current) {
        overlayRef.current.measureInWindow((_x, y, _width, height) => {
          if (keyboardTopYRef.current === null) {
            applyOffset(0);
            return;
          }
          const overlayBottomY = y + height;
          // Re-measuring both after keyboardDidShow and on every overlay layout change
          // ensures adjustResize (Expo Go) settles at 0 with no upward gap, while
          // unresized edge-to-edge windows (standalone APK) lift exactly above the keyboard.
          if (keyboardTopY > 0 && overlayBottomY > 0) {
            const overlap = Math.round(overlayBottomY - keyboardTopY);
            applyOffset(overlap > 2 ? overlap : 0);
          } else {
            applyOffset(fallbackHeight);
          }
        });
      } else {
        applyOffset(fallbackHeight);
      }
    };

    recomputeRef.current = recomputeKeyboardOffset;

    const showSub = Keyboard.addListener(showEvent, (event) => {
      keyboardTopYRef.current = event.endCoordinates.screenY;
      keyboardDurationRef.current = Platform.OS === "ios" && event.duration ? event.duration : 140;
      const keyboardHeight = event.endCoordinates.height;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      // Wait one frame so adjustResize can update SafeAreaView height before measuring.
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        recomputeKeyboardOffset(keyboardHeight);
      });
    });

    const hideSub = Keyboard.addListener(hideEvent, (event) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      keyboardTopYRef.current = null;
      const duration = Platform.OS === "ios" && event?.duration ? event.duration : 140;
      keyboardOffset.value = withTiming(0, {
        duration,
        easing: Easing.out(Easing.cubic),
      });
    });

    return () => {
      recomputeRef.current = null;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardOffset]);

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 24 - keyboardOffset.value }],
  }));

  return (
    <View
      ref={overlayRef}
      collapsable={false}
      onLayout={() => {
        if (keyboardTopYRef.current !== null) {
          recomputeRef.current?.();
        }
      }}
      className="absolute inset-0 z-50"
      style={{ elevation: 50 }}
      pointerEvents="box-none"
    >
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, scrimStyle]}
      >
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
        />
      </Animated.View>
      <Animated.View
        className="absolute left-0 right-0"
        style={[{ bottom: 0 }, sheetStyle]}
        pointerEvents="box-none"
      >
        {children}
      </Animated.View>
    </View>
  );
}

function TabLayer({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <View
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: active ? 1 : 0,
        opacity: active ? 1 : 0,
      }}
    >
      {children}
    </View>
  );
}
