import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, PanResponder, Pressable, Text, View } from "react-native";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ClipboardList, Plus, RefreshCw } from "lucide-react-native";
import { listTaskDates } from "../data/dailyTasks";
import ScreenHeader from "../../../components/ScreenHeader";
import TaskItem from "../components/TaskItem";
import { useDailyTasks } from "../hooks/useDailyTasks";
import { Task } from "../types/task";

interface DailyTasksScreenProps {
  composerVisible: boolean;
  onOpenComposer: (initialTitle: string, isEditing: boolean, onSave: (title: string) => Promise<void>) => void;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function shiftDate(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const GLASS_CARD = {
  backgroundColor: "rgba(235, 241, 237, 0.48)",
  borderColor: "rgba(235, 241, 237, 0.85)",
} as const;

type DailyListRow = { kind: "task"; task: Task } | { kind: "completed-header" };
const NOOP = () => undefined;

export default function DailyTasksScreen({ composerVisible, onOpenComposer }: DailyTasksScreenProps) {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const selectedKey = dateKey(selectedDate);
  const { tasks, loading, error, addTask, updateTask, toggleTask, deleteTask, restoreTask, reorderTasks, refresh } = useDailyTasks(selectedKey);
  const [deletedTask, setDeletedTask] = useState<Task | null>(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [datesWithTasks, setDatesWithTasks] = useState<Set<string>>(new Set());
  const [calendarLoading, setCalendarLoading] = useState(false);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);
  const pendingTasks = activeTasks;
  const completedTasks = useMemo(() => tasks.filter((task) => task.completed), [tasks]);
  const listRows = useMemo<DailyListRow[]>(() => [
    ...pendingTasks.map((task): DailyListRow => ({ kind: "task", task })),
    ...(completedTasks.length ? [{ kind: "completed-header" as const }] : []),
    ...(completedExpanded ? completedTasks.map((task): DailyListRow => ({ kind: "task", task })) : []),
  ], [completedExpanded, completedTasks, pendingTasks]);
  const progress = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
  const todayKey = dateKey(new Date());

  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);
  useEffect(() => {
    if (!calendarVisible) return;
    let cancelled = false;
    const loadingTimer = setTimeout(() => { if (!cancelled) setCalendarLoading(true); }, 0);
    void (async () => {
      const first = dateKey(calendarMonth);
      const next = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1));
      const dates = await listTaskDates(first, next);
      if (!cancelled) setDatesWithTasks(new Set(dates));
    })().catch((cause) => {
      console.error("Failed to load calendar task dates:", cause);
      if (!cancelled) setDatesWithTasks(new Set());
    }).finally(() => { if (!cancelled) setCalendarLoading(false); });
    return () => { cancelled = true; clearTimeout(loadingTimer); };
  }, [calendarVisible, calendarMonth]);

  const panHandlers = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 55 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderTerminationRequest: () => true,
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) > 65 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5) setSelectedDate((current) => shiftDate(current, gesture.dx < 0 ? 1 : -1));
    },
  }).panHandlers, []);

  const onRefresh = async () => {
    const today = new Date();
    setRefreshing(true);
    try {
      setSelectedDate(today);
      await refresh(dateKey(today));
    } finally {
      setRefreshing(false);
    }
  };
  const openCalendar = () => {
    setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    setCalendarVisible(true);
  };
  const selectCalendarDate = (day: number) => {
    setSelectedDate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
    setCalendarVisible(false);
  };
  const openNewTask = useCallback(() => {
    onOpenComposer("", false, async (title) => {
      await addTask(title);
    });
  }, [addTask, onOpenComposer]);
  const handleDelete = useCallback((task: Task) => {
    void (async () => {
      const removed = await deleteTask(task.id);
      if (!removed) return;
      if (undoTimer.current) clearTimeout(undoTimer.current);
      setDeletedTask(removed);
      undoTimer.current = setTimeout(() => setDeletedTask(null), 5000);
    })();
  }, [deleteTask]);
  const editTask = useCallback((task: Task) => {
    onOpenComposer(task.title, true, async (title) => {
      await updateTask(task.id, title);
    });
  }, [onOpenComposer, updateTask]);
  const toggleFromList = useCallback((id: string) => {
    void toggleTask(id);
  }, [toggleTask]);
  const renderTask = useCallback(({ item, drag, isActive }: RenderItemParams<DailyListRow>) => {
    if (item.kind === "completed-header") return <Animated.View layout={LinearTransition.duration(220)} className={`mx-5 mt-3 ${completedExpanded ? "rounded-t-[22px] border-l border-r border-t" : "rounded-[22px] border"}`} style={{ backgroundColor: "rgba(235, 241, 237, 0.48)", borderColor: "rgba(235, 241, 237, 0.85)" }}>
      <Pressable onPress={() => setCompletedExpanded((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: completedExpanded }} className="flex-row items-center justify-between px-4 py-4">
        <Text className="text-[15px] font-extrabold" style={{ color: "#121212" }}>Completed ({completedTasks.length})</Text>
        {completedExpanded ? <ChevronUp size={19} color="#50605a" /> : <ChevronDown size={19} color="#50605a" />}
      </Pressable>
    </Animated.View>;

    const task = item.task;
    const isCompleted = task.completed;
    const sectionTasks = isCompleted ? completedTasks : pendingTasks;
    const first = sectionTasks[0]?.id === task.id;
    const last = sectionTasks[sectionTasks.length - 1]?.id === task.id;
    return <Animated.View layout={isActive ? undefined : LinearTransition.duration(220)} entering={isCompleted ? FadeInDown.duration(170) : undefined} exiting={isCompleted ? FadeOutUp.duration(130) : undefined}>
      <View className={`mx-5 border-l border-r px-4 ${first ? "pt-1" : ""} ${last ? `rounded-b-[22px] border-b pb-2 ${isCompleted ? "mb-3" : ""}` : ""}`} style={{ backgroundColor: "rgba(235, 241, 237, 0.48)", borderColor: "rgba(235, 241, 237, 0.85)" }}>
        <TaskItem task={task} onToggle={toggleFromList} onEdit={editTask} onDelete={handleDelete} drag={isCompleted ? NOOP : drag} isActive={!isCompleted && isActive} showDivider={false} largeText showCompletedDate={isCompleted} />
      </View>
    </Animated.View>;
  }, [completedExpanded, completedTasks, editTask, handleDelete, pendingTasks, toggleFromList]);

  const pendingCardHeader = <View className="mx-5 mt-1 rounded-t-[22px] border-l border-r border-t px-4 pb-2 pt-4" style={{ backgroundColor: "rgba(235, 241, 237, 0.48)", borderColor: "rgba(235, 241, 237, 0.85)" }}>
    <View className="flex-row items-center justify-between">
      <View><Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>Your tasks</Text><Text className="mt-0.5 text-[11px]" style={{ color: "#50605a" }}>{activeTasks.length} pending</Text></View>
      <Pressable
        onPress={openNewTask}
        accessibilityRole="button"
        accessibilityLabel="Add task"
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 74,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 12,
          backgroundColor: "#2d2e2b",
        }}
        className="active:opacity-80"
      >
        <Plus size={14} color="#ebf1ed" strokeWidth={2.8} style={{ marginRight: 5 }} />
        <Text style={{ fontSize: 12, fontWeight: "700", color: "#ebf1ed" }}>Add</Text>
      </Pressable>
    </View>
  </View>;
  const emptyStateCard = <View className="mx-5 mt-1 min-h-[236px] items-center justify-center rounded-[24px] border px-6 py-6" style={GLASS_CARD}>
    <View className="mb-3 h-[54px] w-[54px] items-center justify-center rounded-[20px]" style={{ backgroundColor: "rgba(185, 202, 190, 0.72)", borderWidth: 1, borderColor: "rgba(235, 241, 237, 0.9)" }}>
      {completedTasks.length ? <CheckCircle2 size={28} color="#2d2e2b" strokeWidth={1.8} /> : <ClipboardList size={27} color="#2d2e2b" strokeWidth={1.8} />}
    </View>
    <Text className="text-center text-[17px] font-extrabold" style={{ color: "#121212" }}>{completedTasks.length ? "All tasks completed" : "No tasks yet"}</Text>
    <Text className="mt-1.5 max-w-[250px] text-center text-[13px] leading-5" style={{ color: "#50605a" }}>{completedTasks.length ? "Nice work!" : "Add your to-dos and keep track of them."}</Text>
    <Pressable
      onPress={openNewTask}
      accessibilityRole="button"
      accessibilityLabel="Add task"
      style={{
        marginTop: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        minWidth: 108,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: "#2d2e2b",
      }}
      className="active:opacity-80"
    >
      <Plus size={15} color="#ebf1ed" strokeWidth={2.7} style={{ marginRight: 6 }} />
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#ebf1ed" }}>Add task</Text>
    </Pressable>
  </View>;
  const header = <View className="pb-1">
    <View className="mx-5 mb-3 flex-row items-center justify-between rounded-[20px] border px-3 py-2.5" style={GLASS_CARD}>
      <Pressable className="h-10 w-10 items-center justify-center rounded-xl active:opacity-70" style={{ backgroundColor: "rgba(185, 202, 190, 0.55)" }} onPress={() => setSelectedDate((date) => shiftDate(date, -1))} accessibilityLabel="Previous day"><ChevronLeft size={20} color="#2d2e2b" /></Pressable>
      <View className="flex-1 items-center px-2"><Text className="text-center text-[13px] font-bold" style={{ color: "#121212" }}>{formatDate(selectedDate)}</Text>{selectedKey !== todayKey ? <Pressable onPress={() => setSelectedDate(new Date())}><Text className="mt-1 text-[10px] font-bold" style={{ color: "#50605a" }}>Go to today</Text></Pressable> : null}</View>
      <Pressable className="h-10 w-10 items-center justify-center rounded-xl active:opacity-70" style={{ backgroundColor: "rgba(185, 202, 190, 0.55)" }} onPress={() => setSelectedDate((date) => shiftDate(date, 1))} accessibilityLabel="Next day"><ChevronRight size={20} color="#2d2e2b" /></Pressable>
    </View>
    <View className="mx-5 mb-5 rounded-[22px] p-4" style={{ backgroundColor: "#2d2e2b", borderWidth: 1, borderColor: "rgba(235, 241, 237, 0.2)" }}>
      <View className="mb-3 flex-row items-center justify-between"><View><Text className="text-[13px] font-extrabold" style={{ color: "#ebf1ed" }}>Daily progress</Text><Text className="mt-1 text-[11px]" style={{ color: "#b9cabe" }}>{completedTasks.length} of {tasks.length} complete</Text></View><Text className="text-[21px] font-extrabold" style={{ color: "#ebf1ed" }}>{progress}%</Text></View>
      <View className="h-2 overflow-hidden rounded-full" style={{ backgroundColor: "#50605a" }}><View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: "#b9cabe" }} /></View>
    </View>
    {activeTasks.length ? pendingCardHeader : emptyStateCard}
  </View>;
  const calendarCells = (() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    return [...Array(new Date(year, month, 1).getDay()).fill(null), ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => index + 1)];
  })();

  return <View className="flex-1" pointerEvents={composerVisible ? "none" : "auto"} {...panHandlers}>
    <ScreenHeader
      title={selectedKey === todayKey ? "Today" : selectedDate.toLocaleDateString("en-IN", { weekday: "long" })}
      subtitle="Plan your daily focus."
      right={
        <>
          <Pressable className="h-11 w-11 items-center justify-center rounded-2xl border active:scale-95" style={{ backgroundColor: "rgba(235, 241, 237, 0.48)", borderColor: "rgba(235, 241, 237, 0.85)" }} onPress={() => void onRefresh()} accessibilityRole="button" accessibilityLabel="Refresh and go to today"><RefreshCw size={17} color="#2d2e2b" /></Pressable>
          <Pressable
            onPress={openCalendar}
            accessibilityRole="button"
            accessibilityLabel="Open calendar"
            className="h-11 active:scale-95"
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 108,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: "#2d2e2b",
              borderWidth: 1,
              borderColor: "rgba(235, 241, 237, 0.25)",
            }}
          >
            <CalendarDays size={17} color="#ebf1ed" style={{ marginRight: 7 }} />
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#ebf1ed" }}>Calendar</Text>
          </Pressable>
        </>
      }
    />
    {error ? <View className="mx-5 mt-3 flex-row items-center justify-between rounded-2xl px-4 py-3" style={{ backgroundColor: "rgba(235, 241, 237, 0.88)", borderWidth: 1, borderColor: "#2d2e2b" }}><Text className="flex-1 text-xs" style={{ color: "#2d2e2b" }}>{error}</Text><Pressable onPress={() => void refresh()}><Text className="ml-2 text-xs font-bold" style={{ color: "#121212" }}>Retry</Text></Pressable></View> : null}
    {loading && tasks.length === 0 ? <View className="flex-1 items-center justify-center"><ActivityIndicator color="#2d2e2b" size="large" /></View> : <DraggableFlatList
      data={listRows}
      keyExtractor={(item) => item.kind === "task" ? item.task.id : item.kind}
      renderItem={renderTask}
      onDragEnd={({ data }) => { void reorderTasks(data.flatMap((row) => row.kind === "task" && !row.task.completed ? [row.task] : [])); }}
      ListHeaderComponent={header}
      ListEmptyComponent={undefined}
      contentContainerStyle={{ paddingTop: 4, paddingBottom: 26, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      progressViewOffset={10}
      alwaysBounceVertical
      overScrollMode="always"
    />}
    {deletedTask ? <View className="absolute bottom-4 left-5 right-5 flex-row items-center justify-between rounded-2xl px-4 py-3.5" style={{ backgroundColor: "#2d2e2b" }}><Text className="text-[13px] font-semibold" style={{ color: "#ebf1ed" }}>Task deleted</Text><Pressable onPress={() => { if (undoTimer.current) clearTimeout(undoTimer.current); void restoreTask(deletedTask); setDeletedTask(null); }}><Text className="px-2 py-1 text-[13px] font-extrabold" style={{ color: "#b9cabe" }}>Undo</Text></Pressable></View> : null}
    <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={() => setCalendarVisible(false)}>
      <View className="flex-1 justify-center px-5" style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}>
        <Pressable
          className="absolute inset-0"
          onPress={() => setCalendarVisible(false)}
          accessibilityRole="button"
          accessibilityLabel="Close calendar"
        />
        <Animated.View entering={FadeIn.duration(180)}><View className="rounded-[26px] border p-5" style={{ backgroundColor: "#ebf1ed", borderColor: "rgba(235, 241, 237, 0.96)", shadowColor: "#121212", shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}>
        <View className="mb-4 flex-row items-center justify-between"><Pressable className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: "#b9cabe" }} onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={20} color="#2d2e2b" /></Pressable><View className="items-center"><Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>{calendarMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</Text><Text className="mt-0.5 text-[10px]" style={{ color: "#50605a" }}>{calendarLoading ? "Loading dates…" : "Sage dates have tasks"}</Text></View><Pressable className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: "#b9cabe" }} onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={20} color="#2d2e2b" /></Pressable></View>
        <View className="mb-1 flex-row">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} className="w-[14.2857%] py-2 text-center text-[10px] font-bold" style={{ color: "#50605a" }}>{day}</Text>)}</View>
        <View className="flex-row flex-wrap">{calendarCells.map((day, index) => {
          if (day === null) return <View key={`blank-${index}`} className="h-[46px] w-[14.2857%]" />;
          const key = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
          const hasTasks = datesWithTasks.has(key);
          const selected = key === selectedKey;
          return <Pressable key={key} className="h-[46px] w-[14.2857%] items-center justify-center" onPress={() => selectCalendarDate(day)} accessibilityRole="button" accessibilityLabel={`${key}${hasTasks ? ", has tasks" : ", no tasks"}`}><View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: selected ? "#2d2e2b" : hasTasks ? "#b9cabe" : "transparent" }}><Text className="text-[13px] font-semibold" style={{ color: selected ? "#ebf1ed" : "#121212" }}>{day}</Text></View></Pressable>;
        })}</View>
        <View className="mt-4 flex-row justify-between"><Pressable className="rounded-xl px-4 py-3" style={{ backgroundColor: "#b9cabe" }} onPress={() => { const today = new Date(); setSelectedDate(today); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setCalendarVisible(false); }}><Text className="text-[12px] font-bold" style={{ color: "#121212" }}>Today</Text></Pressable><Pressable className="rounded-xl px-5 py-3" style={{ backgroundColor: "#2d2e2b" }} onPress={() => setCalendarVisible(false)}><Text className="text-[12px] font-bold" style={{ color: "#ebf1ed" }}>Done</Text></Pressable></View>
      </View></Animated.View></View>
    </Modal>
  </View>;
}

