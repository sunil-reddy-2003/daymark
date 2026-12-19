import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, PanResponder, Pressable, Text, View } from "react-native";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { ArrowDownWideNarrow, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ClipboardList, Ellipsis, Plus, RefreshCw } from "lucide-react-native";
import { listTaskDates } from "../data/dailyTasks";
import ScreenHeader from "../../../components/ScreenHeader";
import TaskEditor from "../components/TaskEditor";
import TaskItem from "../components/TaskItem";
import { useDailyTasks } from "../hooks/useDailyTasks";
import { Task } from "../types/task";

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function shiftDate(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

type DailyListRow = { kind: "task"; task: Task } | { kind: "completed-header" };
const NOOP = () => undefined;

export default function DailyTasksScreen() {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const selectedKey = dateKey(selectedDate);
  const { tasks, loading, error, addTask, updateTask, toggleTask, deleteTask, restoreTask, reorderTasks, refresh } = useDailyTasks(selectedKey);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletedTask, setDeletedTask] = useState<Task | null>(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [alphabeticalSort, setAlphabeticalSort] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [datesWithTasks, setDatesWithTasks] = useState<Set<string>>(new Set());
  const [calendarLoading, setCalendarLoading] = useState(false);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);
  const pendingTasks = useMemo(() => alphabeticalSort ? [...activeTasks].sort((a, b) => a.title.localeCompare(b.title)) : activeTasks, [activeTasks, alphabeticalSort]);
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
  const saveTask = async (title: string) => {
    if (editingTask) await updateTask(editingTask.id, title);
    else await addTask(title);
    setEditorVisible(false);
    setEditingTask(null);
  };
  const handleDelete = useCallback((task: Task) => {
    void (async () => {
      const removed = await deleteTask(task.id);
      if (!removed) return;
      if (undoTimer.current) clearTimeout(undoTimer.current);
      setDeletedTask(removed);
      undoTimer.current = setTimeout(() => setDeletedTask(null), 5000);
    })();
  }, [deleteTask]);
  const editTask = useCallback((task: Task) => { setEditingTask(task); setEditorVisible(true); }, []);
  const toggleFromList = useCallback((id: string) => {
    if (activeTasks.some((task) => task.id === id)) setCompletedExpanded(true);
    void toggleTask(id);
  }, [activeTasks, toggleTask]);
  const renderTask = useCallback(({ item, drag, isActive }: RenderItemParams<DailyListRow>) => {
    if (item.kind === "completed-header") return <Animated.View layout={LinearTransition.duration(220)} className={`mx-5 mt-3 border-line bg-white ${completedExpanded ? "rounded-t-[22px] border-l border-r border-t" : "rounded-[22px] border"}`}>
      <Pressable onPress={() => setCompletedExpanded((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: completedExpanded }} className="flex-row items-center justify-between px-4 py-4">
        <Text className="text-[15px] font-extrabold text-emerald">Completed ({completedTasks.length})</Text>
        {completedExpanded ? <ChevronUp size={19} color="#75858A" /> : <ChevronDown size={19} color="#75858A" />}
      </Pressable>
    </Animated.View>;

    const task = item.task;
    const isCompleted = task.completed;
    const sectionTasks = isCompleted ? completedTasks : pendingTasks;
    const first = sectionTasks[0]?.id === task.id;
    const last = sectionTasks[sectionTasks.length - 1]?.id === task.id;
    return <Animated.View layout={isActive ? undefined : LinearTransition.duration(220)} entering={isCompleted ? FadeInDown.duration(170) : undefined} exiting={isCompleted ? FadeOutUp.duration(130) : undefined}>
      <View className={`mx-5 border-l border-r border-line bg-white px-4 ${first ? "pt-1" : ""} ${last ? `rounded-b-[22px] border-b pb-2 ${isCompleted ? "mb-3" : ""}` : ""}`}>
        <TaskItem task={task} onToggle={toggleFromList} onEdit={editTask} onDelete={handleDelete} drag={isCompleted ? NOOP : drag} isActive={!isCompleted && isActive} showDivider={false} largeText showCompletedDate={isCompleted} />
      </View>
    </Animated.View>;
  }, [completedExpanded, completedTasks, editTask, handleDelete, pendingTasks, toggleFromList]);

  const pendingCardHeader = <View className="mx-5 mt-1 rounded-t-[22px] border-l border-r border-t border-line bg-white px-4 pb-2 pt-4">
    <View className="flex-row items-center justify-between">
      <View><Text className="text-[17px] font-extrabold text-emerald">Your tasks</Text><Text className="mt-0.5 text-[11px] text-muted">{activeTasks.length} pending</Text></View>
      <View className="flex-row items-center gap-1.5">
        <Pressable className="h-9 w-9 items-center justify-center rounded-xl bg-canvas" onPress={() => setAlphabeticalSort((sorted) => !sorted)} accessibilityRole="button" accessibilityLabel={alphabeticalSort ? "Sort manually" : "Sort alphabetically"}><ArrowDownWideNarrow size={17} color={alphabeticalSort ? "#203D43" : "#75858A"} /></Pressable>
        <Pressable className="h-9 w-9 items-center justify-center rounded-xl bg-canvas" onPress={() => Alert.alert("Task list options", "Choose how to arrange your pending tasks.", [{ text: "Manual order", onPress: () => setAlphabeticalSort(false) }, { text: "Alphabetical", onPress: () => setAlphabeticalSort(true) }, { text: "Cancel", style: "cancel" }])} accessibilityRole="button" accessibilityLabel="More task list options"><Ellipsis size={18} color="#75858A" /></Pressable>
        <Pressable className="ml-1 flex-row items-center gap-1.5 rounded-xl bg-emerald px-3 py-2 active:opacity-80" onPress={() => { setEditingTask(null); setEditorVisible(true); }}><Plus size={14} color="#CDFF9B" strokeWidth={2.8} /><Text className="text-[11px] font-bold text-leaf">Add</Text></Pressable>
      </View>
    </View>
  </View>;
  const emptyStateCard = <View className="mx-5 mt-1 min-h-[236px] items-center justify-center rounded-[24px] border border-line bg-white px-6 py-6">
    <View className="mb-3 h-[54px] w-[54px] items-center justify-center rounded-[20px] bg-leaf/60">
      {completedTasks.length ? <CheckCircle2 size={28} color="#203D43" strokeWidth={1.8} /> : <ClipboardList size={27} color="#203D43" strokeWidth={1.8} />}
    </View>
    <Text className="text-center text-[17px] font-extrabold text-emerald">{completedTasks.length ? "All tasks completed" : "No tasks yet"}</Text>
    <Text className="mt-1.5 max-w-[250px] text-center text-[13px] leading-5 text-muted">{completedTasks.length ? "Nice work!" : "Add your to-dos and keep track of them."}</Text>
    <Pressable className="mt-4 flex-row items-center gap-1.5 rounded-xl bg-emerald px-4 py-2.5 active:opacity-80" onPress={() => { setEditingTask(null); setEditorVisible(true); }}><Plus size={15} color="#CDFF9B" strokeWidth={2.7} /><Text className="text-[12px] font-bold text-leaf">Add task</Text></Pressable>
  </View>;
  const header = <View className="pb-1">
    <View className="mx-5 mb-3 flex-row items-center justify-between rounded-[20px] border border-line bg-white px-3 py-2.5">
      <Pressable className="h-10 w-10 items-center justify-center rounded-xl bg-canvas active:bg-[#E9F0E7]" onPress={() => setSelectedDate((date) => shiftDate(date, -1))} accessibilityLabel="Previous day"><ChevronLeft size={20} color="#203D43" /></Pressable>
      <View className="flex-1 items-center px-2"><Text className="text-center text-[13px] font-bold text-emerald">{formatDate(selectedDate)}</Text>{selectedKey !== todayKey ? <Pressable onPress={() => setSelectedDate(new Date())}><Text className="mt-1 text-[10px] font-bold text-emerald">Go to today</Text></Pressable> : null}</View>
      <Pressable className="h-10 w-10 items-center justify-center rounded-xl bg-canvas active:bg-[#E9F0E7]" onPress={() => setSelectedDate((date) => shiftDate(date, 1))} accessibilityLabel="Next day"><ChevronRight size={20} color="#203D43" /></Pressable>
    </View>
    <View className="mx-5 mb-5 rounded-[22px] bg-emerald p-4">
      <View className="mb-3 flex-row items-center justify-between"><View><Text className="text-[13px] font-extrabold text-white">Daily progress</Text><Text className="mt-1 text-[11px] text-white/65">{completedTasks.length} of {tasks.length} complete</Text></View><Text className="text-[21px] font-extrabold text-leaf">{progress}%</Text></View>
      <View className="h-2 overflow-hidden rounded-full bg-white/15"><View className="h-full rounded-full bg-leaf" style={{ width: `${progress}%` }} /></View>
    </View>
    {activeTasks.length ? pendingCardHeader : emptyStateCard}
  </View>;
  const calendarCells = (() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    return [...Array(new Date(year, month, 1).getDay()).fill(null), ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => index + 1)];
  })();

  return <View className="flex-1 bg-canvas" {...panHandlers}>
    <ScreenHeader
      title={selectedKey === todayKey ? "Today" : selectedDate.toLocaleDateString("en-IN", { weekday: "long" })}
      subtitle="Plan your daily focus."
      right={
        <>
          <Pressable className="h-11 w-11 items-center justify-center rounded-2xl border border-line bg-white active:scale-95" onPress={() => void onRefresh()} accessibilityRole="button" accessibilityLabel="Refresh and go to today"><RefreshCw size={17} color="#203D43" /></Pressable>
          <Pressable className="h-11 flex-row items-center gap-2 rounded-2xl bg-leaf px-3.5 active:scale-95" onPress={openCalendar} accessibilityRole="button" accessibilityLabel="Open calendar"><CalendarDays size={17} color="#203D43" /><Text className="text-xs font-bold text-emerald">Calendar</Text></Pressable>
        </>
      }
    />
    {error ? <View className="mx-5 mt-3 flex-row items-center justify-between rounded-2xl bg-[#FBEFED] px-4 py-3"><Text className="flex-1 text-xs text-[#9C5148]">{error}</Text><Pressable onPress={() => void refresh()}><Text className="ml-2 text-xs font-bold text-emerald">Retry</Text></Pressable></View> : null}
    {loading && tasks.length === 0 ? <View className="flex-1 items-center justify-center"><ActivityIndicator color="#203D43" size="large" /></View> : <DraggableFlatList
      data={listRows}
      keyExtractor={(item) => item.kind === "task" ? item.task.id : item.kind}
      renderItem={renderTask}
      onDragEnd={({ data }) => { setAlphabeticalSort(false); void reorderTasks(data.flatMap((row) => row.kind === "task" && !row.task.completed ? [row.task] : [])); }}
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
    {deletedTask ? <View className="absolute bottom-4 left-5 right-5 flex-row items-center justify-between rounded-2xl bg-emerald px-4 py-3.5"><Text className="text-[13px] font-semibold text-white">Task deleted</Text><Pressable onPress={() => { if (undoTimer.current) clearTimeout(undoTimer.current); void restoreTask(deletedTask); setDeletedTask(null); }}><Text className="px-2 py-1 text-[13px] font-extrabold text-leaf">Undo</Text></Pressable></View> : null}
    <TaskEditor key={`${editorVisible ? "open" : "closed"}:${editingTask?.id ?? "new"}`} visible={editorVisible} initialTitle={editingTask?.title ?? ""} onCancel={() => { setEditorVisible(false); setEditingTask(null); }} onSave={saveTask} />
    <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={() => setCalendarVisible(false)}>
      <View className="flex-1 justify-center bg-emerald/45 px-5"><Animated.View entering={FadeIn.duration(180)}><View className="rounded-[26px] bg-white p-5 shadow-2xl">
        <View className="mb-4 flex-row items-center justify-between"><Pressable className="h-10 w-10 items-center justify-center rounded-xl bg-canvas" onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={20} color="#203D43" /></Pressable><View className="items-center"><Text className="text-[17px] font-extrabold text-emerald">{calendarMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</Text><Text className="mt-0.5 text-[10px] text-muted">{calendarLoading ? "Loading dates…" : "Leaf dates have tasks"}</Text></View><Pressable className="h-10 w-10 items-center justify-center rounded-xl bg-canvas" onPress={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={20} color="#203D43" /></Pressable></View>
        <View className="mb-1 flex-row">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} className="w-[14.2857%] py-2 text-center text-[10px] font-bold text-muted">{day}</Text>)}</View>
        <View className="flex-row flex-wrap">{calendarCells.map((day, index) => {
          if (day === null) return <View key={`blank-${index}`} className="h-[46px] w-[14.2857%]" />;
          const key = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
          const hasTasks = datesWithTasks.has(key);
          const selected = key === selectedKey;
          return <Pressable key={key} className="h-[46px] w-[14.2857%] items-center justify-center" onPress={() => selectCalendarDate(day)} accessibilityRole="button" accessibilityLabel={`${key}${hasTasks ? ", has tasks" : ", no tasks"}`}><View className={`h-9 w-9 items-center justify-center rounded-full ${selected ? "bg-emerald" : hasTasks ? "bg-leaf" : "bg-transparent"}`}><Text className={`text-[13px] font-semibold ${selected ? "text-leaf" : "text-emerald"}`}>{day}</Text></View></Pressable>;
        })}</View>
        <View className="mt-4 flex-row justify-between"><Pressable className="rounded-xl bg-canvas px-4 py-3" onPress={() => { const today = new Date(); setSelectedDate(today); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setCalendarVisible(false); }}><Text className="text-[12px] font-bold text-emerald">Today</Text></Pressable><Pressable className="rounded-xl bg-emerald px-5 py-3" onPress={() => setCalendarVisible(false)}><Text className="text-[12px] font-bold text-leaf">Done</Text></Pressable></View>
      </View></Animated.View></View>
    </Modal>
  </View>;
}

