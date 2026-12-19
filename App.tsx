import "./global.css";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { CircleUserRound } from "lucide-react-native";
import DailyTasksScreen from "./src/features/dailyTasks/screens/DailyTasksScreen";
import CommonTasksScreen from "./src/features/commonTasks/screens/CommonTasksScreen";
import GoalsScreen from "./src/features/countdownGoals/screens/GoalsScreen";
import DiaryScreen from "./src/features/diary/screens/DiaryScreen";
import FloatingNavbar, { NavTab } from "./src/components/FloatingNavbar";
import ScreenHeader from "./src/components/ScreenHeader";
import { syncHomeNotesWidget } from "./src/widgets/homeNotesWidgetBridge";
import { useCommonTasks } from "./src/features/commonTasks/hooks/useCommonTasks";
import { CommonTask } from "./src/features/commonTasks/types/commonTask";

export default function App() {
  const [tab, setTab] = useState<NavTab>("home");
  const [homeComposerOpen, setHomeComposerOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [editingTask, setEditingTask] = useState<CommonTask | null>(null);
  const inputRef = useRef<TextInputInstance | null>(null);
  const wasComposerOpen = useRef(false);
  const { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, reorderTasks } = useCommonTasks();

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

  const closeComposer = useCallback(() => setHomeComposerOpen(false), []);
  const handleSelectTab = useCallback((nextTab: NavTab) => {
    closeComposer();
    setTab(nextTab);
  }, [closeComposer]);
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

  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#F6F8F4" }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F6F8F4" }} edges={["top", "left", "right", "bottom"]}>
      <View className="flex-1">
        <Animated.View
          key={tab}
          entering={FadeIn.duration(220)}
          exiting={FadeOut.duration(110)}
          style={{ flex: 1 }}
        >
          {tab === "tasks" ? <DailyTasksScreen /> : tab === "goals" ? <GoalsScreen /> : tab === "home" ? <CommonTasksScreen tasks={tasks} loading={loading} error={error} refresh={refresh} toggleTask={toggleTask} deleteTask={deleteTask} reorderTasks={reorderTasks} composerVisible={homeComposerOpen} onAddNote={openNewNote} onEditNote={editNote} /> : tab === "diary" ? <DiaryScreen /> : <UserScreen />}
        </Animated.View>
        <FloatingNavbar activeTab={tab} onSelectTab={handleSelectTab} />
        {homeComposerOpen && tab === "home" ? <View className="absolute inset-0 z-50" style={{ elevation: 50 }} pointerEvents="box-none">
          <Pressable className="absolute inset-0 bg-black/45" onPress={closeComposer} accessibilityRole="button" accessibilityLabel="Dismiss note composer" />
          <KeyboardAvoidingView className="absolute left-0 right-0" style={{ bottom: 0 }} behavior={Platform.OS === "ios" ? "position" : undefined} keyboardVerticalOffset={0}>
            <View className="flex-row items-center gap-2.5 bg-white px-5 pb-3 pt-3" pointerEvents="auto">
              <TextInput
                ref={inputRef}
                autoFocus
                className="min-h-[48px] flex-1 rounded-2xl bg-canvas px-4 py-3 text-[14px] text-emerald"
                placeholder="Write a note..."
                placeholderTextColor="#96A3A2"
                value={noteDraft}
                onChangeText={setNoteDraft}
                maxLength={160}
                returnKeyType="done"
                onSubmitEditing={() => void saveNote()}
                accessibilityLabel={editingTask ? "Edit note" : "New note"}
              />
              <Pressable onPress={() => void saveNote()} disabled={!noteDraft.trim()} accessibilityRole="button" accessibilityLabel="Save note" className="px-2 py-3 active:opacity-70">
                <Text className={`text-[13px] font-bold ${noteDraft.trim() ? "text-emerald" : "text-muted opacity-50"}`}>Save</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View> : null}
      </View>
    </SafeAreaView>
  </GestureHandlerRootView>;
}

function UserScreen() {
  return <View className="flex-1 bg-canvas">
    <ScreenHeader title="Your space" subtitle="Profile and preferences." />
    <View className="flex-1 items-center justify-center px-8 pb-16">
      <View className="mb-5 h-16 w-16 items-center justify-center rounded-[22px] bg-leaf"><CircleUserRound size={27} color="#203D43" /></View>
      <Text className="text-[26px] font-extrabold tracking-tight text-emerald">Your space</Text>
      <Text className="mt-2 text-center text-sm leading-5 text-muted">Profile and preferences will live here.</Text>
    </View>
  </View>;
}
