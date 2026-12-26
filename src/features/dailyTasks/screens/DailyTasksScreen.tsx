import { hexToRgba } from "../../../theme/themes";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../../../theme/useTheme";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Plus, RefreshCw } from "lucide-react-native";
import { DeletedTaskSnapshot, listDailyTasksSync, listTaskDates } from "../data/dailyTasks";
import { syncDailyTasksWidget } from "../../../widgets/dailyTasksWidgetBridge";
import CompletedHeaderBar from "../../../components/CompletedHeaderBar";
import ScreenHeader from "../../../components/ScreenHeader";
import TaskItem from "../components/TaskItem";
import { useDailyTasks } from "../hooks/useDailyTasks";
import { Task, TaskRepeatRule } from "../types/task";

interface DailyTasksScreenProps {
  composerVisible: boolean;
  onOpenComposer: (
    initialTitle: string,
    isEditing: boolean,
    initialDate: string,
    initialRepeatRule: TaskRepeatRule | null,
    onSave: (title: string, repeatRule: TaskRepeatRule | null) => Promise<void>,
  ) => void;
  onRegisterResetHandler?: (handler: (() => void) | null) => void;
  onRegisterWidgetActions?: (
    actions: {
      refresh: () => void;
      openNewTodayTask: () => void;
      editTodayTask: (id: string) => void;
    } | null,
  ) => void;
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



type DailyListRow = { kind: "task"; task: Task } | { kind: "completed-header" };
const NOOP = () => undefined;

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const CALENDAR_BODY_HEIGHT = 298;

export default function DailyTasksScreen({ composerVisible, onOpenComposer, onRegisterResetHandler, onRegisterWidgetActions }: DailyTasksScreenProps) {
  const theme = useTheme();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const selectedKey = dateKey(selectedDate);
  const { tasks, loading, error, addTask, updateTask, toggleTask, deleteTask, restoreTask, reorderTasks, refresh } = useDailyTasks(selectedKey);
  const [deletedTask, setDeletedTask] = useState<DeletedTaskSnapshot | null>(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarView, setCalendarView] = useState<"days" | "years" | "months">("days");
  const [yearPageStart, setYearPageStart] = useState(() => new Date().getFullYear() - 4);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [datesWithTasks, setDatesWithTasks] = useState<Set<string>>(new Set());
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
  const todayDate = new Date();
  const todayKey = dateKey(todayDate);
  const yesterdayKey = dateKey(shiftDate(todayDate, -1));
  const tomorrowKey = dateKey(shiftDate(todayDate, 1));
  const isToday = selectedKey === todayKey;
  const isPastDay = selectedKey < todayKey;
  const headerTitle = isToday
    ? "Today"
    : selectedKey === yesterdayKey
      ? "Yesterday"
      : selectedKey === tomorrowKey
        ? "Tomorrow"
        : selectedDate.toLocaleDateString("en-IN", { weekday: "long" });
  const dateContainerStyle = isToday
    ? { backgroundColor: "#121212", borderColor: "#121212" }
    : theme.frostedCard;
  const dateTextColor = isToday ? theme.surface : "#121212";
  const dateChevronColor = isToday ? theme.surface : theme.charcoal;

  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);
  useEffect(() => {
    if (!calendarVisible) return;
    let cancelled = false;
    void (async () => {
      const first = dateKey(calendarMonth);
      const next = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1));
      const dates = await listTaskDates(first, next);
      if (!cancelled) setDatesWithTasks(new Set(dates));
    })().catch((cause) => {
      console.error("Failed to load calendar task dates:", cause);
      if (!cancelled) setDatesWithTasks(new Set());
    });
    return () => { cancelled = true; };
  }, [calendarVisible, calendarMonth]);

  const swipeRef = useRef<any>(null);
  const swipeX = useSharedValue(0);
  const swipeTriggered = useSharedValue(false);
  const stepDay = useCallback((delta: number) => {
    setSelectedDate((current) => shiftDate(current, delta));
  }, []);

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .withRef(swipeRef)
        .activeOffsetX([-16, 16])
        .failOffsetY([-8, 8])
        .onBegin(() => {
          swipeTriggered.value = false;
        })
        .onUpdate((event) => {
          swipeX.value = Math.max(-110, Math.min(110, event.translationX * 0.5));
        })
        .onEnd((event) => {
          const isQuickFlick = Math.abs(event.velocityX) > 260;
          const isDrag = Math.abs(event.translationX) > 42;
          if (isQuickFlick || isDrag) {
            swipeTriggered.value = true;
            const delta = (isQuickFlick ? event.velocityX : event.translationX) < 0 ? 1 : -1;
            swipeX.value = delta > 0 ? 78 : -78;
            swipeX.value = withSpring(0, { damping: 22, stiffness: 250, mass: 0.78 });
            runOnJS(stepDay)(delta);
          } else {
            swipeX.value = withSpring(0, { damping: 22, stiffness: 260, mass: 0.72 });
          }
        })
        .onFinalize(() => {
          if (!swipeTriggered.value) {
            swipeX.value = withSpring(0, { damping: 22, stiffness: 260, mass: 0.72 });
          }
        }),
    [stepDay, swipeTriggered, swipeX],
  );

  const dayContentStyle = useAnimatedStyle(() => {
    const absX = Math.abs(swipeX.value);
    const tiltDeg = (swipeX.value / 110) * 4.2;
    const scale = 1 - Math.min(0.055, absX / 1500);
    const opacity = 1 - Math.min(0.28, absX / 300);
    return {
      opacity,
      transform: [
        { perspective: 900 },
        { translateX: swipeX.value },
        { rotateY: `${tiltDeg}deg` },
        { rotateZ: `${tiltDeg * 0.35}deg` },
        { scale },
      ],
    };
  });

  const onRefresh = useCallback(async () => {
    const today = new Date();
    setSelectedDate(today);
    await refresh(dateKey(today));
  }, [refresh]);
  const openCalendar = () => {
    setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    setYearPageStart(selectedDate.getFullYear() - 4);
    setCalendarView("days");
    setCalendarVisible(true);
  };
  const closeCalendar = useCallback(() => {
    setCalendarVisible(false);
    setCalendarView("days");
  }, []);

  useEffect(() => {
    const todayKeyValue = dateKey(new Date());
    syncDailyTasksWidget(listDailyTasksSync(todayKeyValue));
  }, [tasks, selectedKey]);

  useEffect(() => {
    if (!onRegisterWidgetActions) return;
    onRegisterWidgetActions({
      refresh: () => {
        void refresh();
      },
      openNewTodayTask: () => {
        const today = new Date();
        const todayKeyValue = dateKey(today);
        setSelectedDate(today);
        setCalendarVisible(false);
        onOpenComposer("", false, todayKeyValue, null, async (title, repeatRule) => {
          await addTask(title, repeatRule);
        });
      },
      editTodayTask: (id: string) => {
        const today = new Date();
        const todayKeyValue = dateKey(today);
        setSelectedDate(today);
        setCalendarVisible(false);
        const target = listDailyTasksSync(todayKeyValue).find((item) => item.id === id);
        if (!target) return;
        onOpenComposer(
          target.title,
          true,
          target.date,
          target.repeatRule ?? null,
          async (title, repeatRule) => {
            await updateTask(target.id, title, repeatRule);
          },
        );
      },
    });
    return () => onRegisterWidgetActions(null);
  }, [addTask, onOpenComposer, onRegisterWidgetActions, refresh, updateTask]);

  useEffect(() => {
    if (!onRegisterResetHandler) return;
    onRegisterResetHandler(() => {
      closeCalendar();
      void onRefresh();
    });
    return () => onRegisterResetHandler(null);
  }, [closeCalendar, onRefresh, onRegisterResetHandler]);
  const selectCalendarDate = (day: number) => {
    setSelectedDate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
    closeCalendar();
  };
  const handleCalendarHeaderPress = () => {
    if (calendarView === "days") {
      setYearPageStart(calendarMonth.getFullYear() - 4);
      setCalendarView("years");
    } else if (calendarView === "months") {
      setYearPageStart(calendarMonth.getFullYear() - 4);
      setCalendarView("years");
    } else {
      setCalendarView("days");
    }
  };
  const handleCalendarPrev = () => {
    if (calendarView === "years") setYearPageStart((y) => y - 12);
    else if (calendarView === "months") setCalendarMonth((m) => new Date(m.getFullYear() - 1, m.getMonth(), 1));
    else shiftCalendarMonth(-1);
  };
  const handleCalendarNext = () => {
    if (calendarView === "years") setYearPageStart((y) => y + 12);
    else if (calendarView === "months") setCalendarMonth((m) => new Date(m.getFullYear() + 1, m.getMonth(), 1));
    else shiftCalendarMonth(1);
  };
  const openNewTask = useCallback(() => {
    onOpenComposer("", false, selectedKey, null, async (title, repeatRule) => {
      await addTask(title, repeatRule);
    });
  }, [addTask, onOpenComposer, selectedKey]);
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
    onOpenComposer(task.title, true, selectedKey, task.repeatRule ?? null, async (title, repeatRule) => {
      await updateTask(task.id, title, repeatRule);
    });
  }, [onOpenComposer, selectedKey, updateTask]);
  const toggleFromList = useCallback((id: string) => {
    void toggleTask(id);
  }, [toggleTask]);
  const renderTask = useCallback(({ item, drag, isActive }: RenderItemParams<DailyListRow>) => {
    if (item.kind === "completed-header") return <View className={`mx-5 mt-3 overflow-hidden ${completedExpanded ? "rounded-t-[22px]" : "rounded-[22px]"}`} style={{ backgroundColor: hexToRgba(theme.surface, 0.48) }}>
      <CompletedHeaderBar
        count={completedTasks.length}
        expanded={completedExpanded}
        onPress={() => setCompletedExpanded((open) => !open)}
      />
    </View>;

    const task = item.task;
    const isCompleted = task.completed;
    const sectionTasks = isCompleted ? completedTasks : pendingTasks;
    const rowIndex = sectionTasks.findIndex((t) => t.id === task.id);
    const first = rowIndex === 0;
    const last = rowIndex === sectionTasks.length - 1;
    return <View className={`mx-5 px-4 ${first ? "pt-1" : ""} ${last ? `rounded-b-[22px] pb-2 ${isCompleted ? "mb-3" : ""}` : ""}`} style={{ backgroundColor: hexToRgba(theme.surface, 0.48) }}>
      <TaskItem task={task} onToggle={toggleFromList} onEdit={editTask} onDelete={handleDelete} drag={isCompleted || isPastDay ? NOOP : drag} isActive={!isCompleted && !isPastDay && isActive} showDivider={false} largeText showCompletedDate={isCompleted} readOnly={isPastDay} />
    </View>;
  }, [completedExpanded, completedTasks, editTask, handleDelete, isPastDay, pendingTasks, toggleFromList]);

  const pendingCardHeader = <View className="mx-5 mt-1 rounded-t-[22px] px-4 pb-2 pt-4" style={{ backgroundColor: hexToRgba(theme.surface, 0.48) }}>
    <View className="flex-row items-center justify-between">
      <View><Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>Your tasks</Text><Text className="mt-0.5 text-[11px]" style={{ color: theme.muted }}>{activeTasks.length} pending</Text></View>
      {!isPastDay ? (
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
            backgroundColor: theme.charcoal,
          }}
          className="active:opacity-80"
        >
          <Plus size={14} color={theme.surface} strokeWidth={2.8} style={{ marginRight: 5 }} />
          <Text style={{ fontSize: 12, fontWeight: "700", color: theme.surface }}>Add</Text>
        </Pressable>
      ) : null}
    </View>
  </View>;
  const emptyStateCard = <View className="mx-5 mt-1 min-h-[236px] items-center justify-center rounded-[24px] px-6 py-6" style={theme.frostedCard}>
    <View className="mb-3 h-[54px] w-[54px] items-center justify-center rounded-[20px]" style={{ backgroundColor: hexToRgba(theme.mid, 0.72) }}>
      {completedTasks.length ? <CheckCircle2 size={28} color={theme.charcoal} strokeWidth={1.8} /> : <ClipboardList size={27} color={theme.charcoal} strokeWidth={1.8} />}
    </View>
    <Text className="text-center text-[17px] font-extrabold" style={{ color: "#121212" }}>{completedTasks.length ? "All tasks completed" : "No tasks yet"}</Text>
    <Text className="mt-1.5 max-w-[250px] text-center text-[13px] leading-5" style={{ color: theme.muted }}>{completedTasks.length ? "Nice work!" : isPastDay ? "No tasks were scheduled for this day." : "Add your to-dos and keep track of them."}</Text>
    {!isPastDay ? (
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
          backgroundColor: theme.charcoal,
        }}
        className="active:opacity-80"
      >
        <Plus size={15} color={theme.surface} strokeWidth={2.7} style={{ marginRight: 6 }} />
        <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.surface }}>Add task</Text>
      </Pressable>
    ) : null}
  </View>;
  const header = <View className="pb-1">
    <View className="mx-5 mb-3 flex-row items-center justify-between rounded-[20px] border px-3 py-2.5" style={dateContainerStyle}>
      <Pressable className="h-10 w-10 items-center justify-center active:opacity-60" onPress={() => setSelectedDate((date) => shiftDate(date, -1))} accessibilityLabel="Previous day"><ChevronLeft size={22} color={dateChevronColor} strokeWidth={2.6} /></Pressable>
      <Pressable
        className="flex-1 items-center px-2 py-1 active:opacity-60"
        onPress={openCalendar}
        accessibilityRole="button"
        accessibilityLabel="Open calendar"
      >
        <Text className="text-center text-[13px] font-bold" style={{ color: dateTextColor }}>{formatDate(selectedDate)}</Text>
      </Pressable>
      <Pressable className="h-10 w-10 items-center justify-center active:opacity-60" onPress={() => setSelectedDate((date) => shiftDate(date, 1))} accessibilityLabel="Next day"><ChevronRight size={22} color={dateChevronColor} strokeWidth={2.6} /></Pressable>
    </View>
    <DailyProgressCard
      completedCount={completedTasks.length}
      totalCount={tasks.length}
      progress={progress}
    />
    {activeTasks.length ? pendingCardHeader : emptyStateCard}
  </View>;
  const calendarReveal = useSharedValue(0);

  useEffect(() => {
    if (calendarVisible) {
      calendarReveal.value = 0;
      calendarReveal.value = withTiming(1, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      calendarReveal.value = 0;
    }
  }, [calendarReveal, calendarVisible]);

  const calendarCardStyle = useAnimatedStyle(() => ({
    opacity: calendarReveal.value,
    transform: [
      { translateY: (1 - calendarReveal.value) * 18 },
      { scale: 0.92 + calendarReveal.value * 0.08 },
    ],
  }));

  const calendarSwipeX = useSharedValue(0);
  const calendarSwipeTriggered = useSharedValue(false);
  const shiftCalendarMonth = useCallback((delta: number) => {
    setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + delta, 1));
  }, []);
  const handleCalendarSwipeStep = useCallback((delta: number) => {
    if (calendarView === "years") {
      setYearPageStart((y) => y + delta * 12);
    } else if (calendarView === "months") {
      setCalendarMonth((m) => new Date(m.getFullYear() + delta, m.getMonth(), 1));
    } else {
      shiftCalendarMonth(delta);
    }
  }, [calendarView, shiftCalendarMonth]);

  const calendarSwipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-12, 12])
        .onBegin(() => {
          calendarSwipeTriggered.value = false;
        })
        .onUpdate((event) => {
          calendarSwipeX.value = Math.max(-90, Math.min(90, event.translationX * 0.55));
        })
        .onEnd((event) => {
          const isQuickFlick = Math.abs(event.velocityX) > 260;
          const isDrag = Math.abs(event.translationX) > 40;
          if (isQuickFlick || isDrag) {
            calendarSwipeTriggered.value = true;
            const delta = (isQuickFlick ? event.velocityX : event.translationX) < 0 ? 1 : -1;
            calendarSwipeX.value = delta > 0 ? 64 : -64;
            calendarSwipeX.value = withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 });
            runOnJS(handleCalendarSwipeStep)(delta);
          } else {
            calendarSwipeX.value = withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 });
          }
        })
        .onFinalize(() => {
          if (!calendarSwipeTriggered.value) {
            calendarSwipeX.value = withSpring(0, { damping: 24, stiffness: 300, mass: 0.7 });
          }
        }),
    [calendarSwipeTriggered, calendarSwipeX, handleCalendarSwipeStep],
  );

  const calendarGridStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: calendarSwipeX.value }],
    opacity: 1 - Math.min(0.25, Math.abs(calendarSwipeX.value) / 220),
  }));

  const calendarWeeks = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
    while (cells.length < 42) {
      cells.push(null);
    }
    const weeks: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [calendarMonth]);

  return <GestureDetector gesture={swipeGesture}><View className="flex-1" pointerEvents={composerVisible ? "none" : "auto"}>
    <ScreenHeader
      title={headerTitle}
      subtitle="Plan your daily focus."
      right={
        <>
          <RefreshButton onPress={() => void onRefresh()} />
          <CalendarButton onPress={openCalendar} />
        </>
      }
    />
    <Animated.View style={[{ flex: 1 }, dayContentStyle]}>
    {error ? <View className="mx-5 mt-3 flex-row items-center justify-between rounded-2xl px-4 py-3" style={{ backgroundColor: hexToRgba(theme.surface, 0.88), borderWidth: 1, borderColor: theme.charcoal }}><Text className="flex-1 text-xs" style={{ color: theme.charcoal }}>{error}</Text><Pressable onPress={() => void refresh()}><Text className="ml-2 text-xs font-bold" style={{ color: "#121212" }}>Retry</Text></Pressable></View> : null}
    {loading && tasks.length === 0 ? <View className="flex-1 items-center justify-center"><ActivityIndicator color={theme.charcoal} size="large" /></View> : <DraggableFlatList
      data={listRows}
      keyExtractor={(item) => item.kind === "task" ? item.task.id : item.kind}
      renderItem={renderTask}
      onDragEnd={({ data }) => {
        if (isPastDay) return;
        void reorderTasks(data.flatMap((row) => row.kind === "task" && !row.task.completed ? [row.task] : []));
      }}
      activationDistance={12}
      simultaneousHandlers={swipeRef}
      ListHeaderComponent={header}
      ListEmptyComponent={undefined}
      contentContainerStyle={{ paddingTop: 4, paddingBottom: 110, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical
      overScrollMode="always"
    />}
    </Animated.View>
    {!composerVisible && !isPastDay ? (
      <Pressable
        onPress={openNewTask}
        accessibilityRole="button"
        accessibilityLabel="Add task"
        className="absolute right-5 h-14 w-14 items-center justify-center rounded-2xl active:scale-95"
        style={{
          bottom: 108,
          backgroundColor: theme.charcoal,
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
    {deletedTask ? <View className="absolute left-5 right-5 flex-row items-center justify-between rounded-2xl px-4 py-3.5" style={{ bottom: 108, backgroundColor: theme.charcoal }}><Text className="text-[13px] font-semibold" style={{ color: theme.surface }}>{deletedTask.series ? "Recurring task deleted" : "Task deleted"}</Text><Pressable onPress={() => { if (undoTimer.current) clearTimeout(undoTimer.current); void restoreTask(deletedTask); setDeletedTask(null); }}><Text className="px-2 py-1 text-[13px] font-extrabold" style={{ color: theme.mid }}>Undo</Text></Pressable></View> : null}
    <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={closeCalendar}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View className="flex-1 justify-center px-5" style={{ backgroundColor: "rgba(18, 18, 18, 0.45)" }}>
        <Pressable
          className="absolute inset-0"
          onPress={closeCalendar}
          accessibilityRole="button"
          accessibilityLabel="Close calendar"
        />
        <GestureDetector gesture={calendarSwipeGesture}>
        <Animated.View style={calendarCardStyle}>
          <View className="overflow-hidden rounded-[26px] border p-5" style={{ backgroundColor: theme.surface, borderColor: hexToRgba(theme.surface, 0.96), shadowColor: "#121212", shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}>
            <View className="mb-4 flex-row items-center justify-between">
              <Pressable
                className="h-10 w-10 items-center justify-center active:opacity-60"
                onPress={handleCalendarPrev}
                accessibilityRole="button"
                accessibilityLabel={calendarView === "years" ? "Previous years" : calendarView === "months" ? "Previous year" : "Previous month"}
              >
                <ChevronLeft size={22} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
              <Pressable
                onPress={handleCalendarHeaderPress}
                accessibilityRole="button"
                accessibilityLabel="Select year and month"
                className="items-center px-3 py-1 active:opacity-60"
              >
                <Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>
                  {calendarView === "years"
                    ? `${yearPageStart} – ${yearPageStart + 11}`
                    : calendarView === "months"
                      ? String(calendarMonth.getFullYear())
                      : calendarMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </Text>
                <Text className="mt-0.5 text-[10px]" style={{ color: theme.muted }}>
                  {calendarView === "years"
                    ? "Tap a year"
                    : calendarView === "months"
                      ? "Tap a month"
                      : "Highlighted dates have tasks"}
                </Text>
              </Pressable>
              <Pressable
                className="h-10 w-10 items-center justify-center active:opacity-60"
                onPress={handleCalendarNext}
                accessibilityRole="button"
                accessibilityLabel={calendarView === "years" ? "Next years" : calendarView === "months" ? "Next year" : "Next month"}
              >
                <ChevronRight size={22} color={theme.charcoal} strokeWidth={2.5} />
              </Pressable>
            </View>
            <View style={{ height: CALENDAR_BODY_HEIGHT, justifyContent: "center" }}>
              {calendarView === "years" ? (
                <Animated.View style={calendarGridStyle}>
                  {[0, 3, 6, 9].map((rowStart) => (
                    <View key={`year-row-${rowStart}`} className="flex-row">
                      {[0, 1, 2].map((offset) => {
                        const year = yearPageStart + rowStart + offset;
                        const isThisYear = year === new Date().getFullYear();
                        return (
                          <Pressable
                            key={year}
                            onPress={() => {
                              setCalendarMonth(new Date(year, calendarMonth.getMonth(), 1));
                              setCalendarView("months");
                            }}
                            style={{ flex: 1, height: 64, alignItems: "center", justifyContent: "center" }}
                            className="active:opacity-70"
                          >
                            <View
                              className="min-w-[78px] items-center justify-center rounded-2xl px-3 py-2.5"
                              style={isThisYear ? { backgroundColor: theme.charcoal } : undefined}
                            >
                              <Text
                                className="text-[16px] font-bold"
                                style={{ color: isThisYear ? theme.surface : "#121212" }}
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
                <Animated.View style={calendarGridStyle}>
                  {[0, 3, 6, 9].map((rowStart) => (
                    <View key={`month-row-${rowStart}`} className="flex-row">
                      {[0, 1, 2].map((offset) => {
                        const monthIndex = rowStart + offset;
                        const now = new Date();
                        const isThisMonth =
                          calendarMonth.getFullYear() === now.getFullYear() &&
                          monthIndex === now.getMonth();
                        return (
                          <Pressable
                            key={MONTH_LABELS[monthIndex]}
                            onPress={() => {
                              setCalendarMonth(new Date(calendarMonth.getFullYear(), monthIndex, 1));
                              setCalendarView("days");
                            }}
                            style={{ flex: 1, height: 64, alignItems: "center", justifyContent: "center" }}
                            className="active:opacity-70"
                          >
                            <View
                              className="min-w-[78px] items-center justify-center rounded-2xl px-3 py-2.5"
                              style={isThisMonth ? { backgroundColor: theme.charcoal } : undefined}
                            >
                              <Text
                                className="text-[16px] font-bold"
                                style={{ color: isThisMonth ? theme.surface : "#121212" }}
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
                <Animated.View style={calendarGridStyle}>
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
                          return <View key={`blank-${weekIndex}-${dayIndex}`} style={{ flex: 1, height: 44 }} />;
                        }
                        const key = dateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                        const hasTasks = datesWithTasks.has(key);
                        const selected = key === selectedKey;
                        const isSunday = dayIndex === 0;
                        return (
                          <Pressable
                            key={key}
                            style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center" }}
                            onPress={() => selectCalendarDate(day)}
                            accessibilityRole="button"
                            accessibilityLabel={`${key}${hasTasks ? ", has tasks" : ", no tasks"}`}
                          >
                            <View
                              className="h-9 w-9 items-center justify-center rounded-full"
                              style={{ backgroundColor: selected ? theme.charcoal : hasTasks ? theme.mid : "transparent" }}
                            >
                              <Text
                                className="text-[13px] font-semibold"
                                style={{ color: selected ? theme.surface : isSunday ? "#B24C43" : "#121212" }}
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
              <Pressable className="rounded-xl px-4 py-3" style={{ backgroundColor: theme.mid }} onPress={() => { const today = new Date(); setSelectedDate(today); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); closeCalendar(); }}>
                <Text className="text-[12px] font-bold" style={{ color: "#121212" }}>Today</Text>
              </Pressable>
              <Pressable className="rounded-xl px-5 py-3" style={{ backgroundColor: theme.charcoal }} onPress={closeCalendar}>
                <Text className="text-[12px] font-bold" style={{ color: theme.surface }}>Done</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
        </GestureDetector>
      </View>
      </GestureHandlerRootView>
    </Modal>
  </View></GestureDetector>;
}

function RefreshButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const rotation = useSharedValue(0);
  const [spinCount, setSpinCount] = useState(0);

  useEffect(() => {
    if (spinCount === 0) return;
    rotation.value = withTiming(spinCount * 180, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [rotation, spinCount]);

  const handlePress = useCallback(() => {
    setSpinCount((c) => c + 1);
    onPress();
  }, [onPress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Pressable
      className="h-11 w-11 items-center justify-center rounded-2xl active:scale-95"
      style={{
        backgroundColor: hexToRgba(theme.surface, 0.48),
      }}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Refresh and go to today"
    >
      <Animated.View style={iconStyle}>
        <RefreshCw size={17} color={theme.charcoal} />
      </Animated.View>
    </Pressable>
  );
}

function CalendarButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const sweep = useSharedValue(0);
  const sweepOpacity = useSharedValue(0);
  const [sweepKey, setSweepKey] = useState(0);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (openTimer.current) clearTimeout(openTimer.current);
    };
  }, []);

  useEffect(() => {
    if (sweepKey === 0) return;
    sweep.value = 0;
    sweepOpacity.value = 1;
    sweep.value = withTiming(1, {
      duration: 360,
      easing: Easing.out(Easing.cubic),
    });
    sweepOpacity.value = withTiming(0, {
      duration: 420,
      easing: Easing.in(Easing.quad),
    });
  }, [sweep, sweepKey, sweepOpacity]);

  const handlePress = useCallback(() => {
    setSweepKey((k) => k + 1);
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = setTimeout(() => {
      openTimer.current = null;
      onPress();
    }, 380);
  }, [onPress]);

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweepOpacity.value,
    transform: [{ scale: sweep.value * 12 }],
  }));

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Open calendar"
      className="relative h-11 overflow-hidden active:scale-95"
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        minWidth: 108,
        paddingHorizontal: 14,
        borderRadius: 16,
        backgroundColor: theme.charcoal,
        borderWidth: 1,
        borderColor: hexToRgba(theme.surface, 0.25),
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            right: -12,
            bottom: -12,
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: theme.slate,
          },
          sweepStyle,
        ]}
      />
      <CalendarDays size={17} color={theme.surface} style={{ marginRight: 7 }} />
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.surface }}>Calendar</Text>
    </Pressable>
  );
}

function DailyProgressCard({
  completedCount,
  totalCount,
  progress,
}: {
  completedCount: number;
  totalCount: number;
  progress: number;
}) {
  const theme = useTheme();
  const animatedProgress = useSharedValue(progress);
  const [displayProgress, setDisplayProgress] = useState(progress);
  const displayedRef = useRef(progress);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, {
      duration: 850,
      easing: Easing.out(Easing.cubic),
    });

    const startValue = displayedRef.current;
    const endValue = progress;
    if (startValue === endValue) return;

    const duration = 850;
    const startTime = Date.now();
    let frameId = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out matching the bar fill animation
      const eased = 1 - Math.pow(1 - t, 3);
      const nextValue = Math.round(startValue + (endValue - startValue) * eased);
      displayedRef.current = nextValue;
      setDisplayProgress(nextValue);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [animatedProgress, progress]);

  const barFillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value}%`,
  }));

  return (
    <View
      className="mx-5 mb-5 rounded-[22px] p-4"
      style={{
        backgroundColor: theme.charcoal,
      }}
    >
      <View className="mb-3 flex-row items-center justify-between">
        <View>
          <Text className="text-[13px] font-extrabold" style={{ color: theme.surface }}>
            Daily progress
          </Text>
          <Text className="mt-1 text-[11px]" style={{ color: theme.mid }}>
            {completedCount} of {totalCount} complete
          </Text>
        </View>
        <Text className="text-[21px] font-extrabold" style={{ color: theme.surface }}>
          {displayProgress}%
        </Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full" style={{ backgroundColor: theme.muted }}>
        <Animated.View
          className="h-full rounded-full"
          style={[{ backgroundColor: theme.mid }, barFillStyle]}
        />
      </View>
    </View>
  );
}

