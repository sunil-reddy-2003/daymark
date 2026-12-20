import React, { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import Animated, { Easing, FadeInDown } from "react-native-reanimated";
import { CheckCircle2, ChevronDown, ChevronUp, ClipboardList, Plus } from "lucide-react-native";
import ScreenHeader from "../../../components/ScreenHeader";
import TaskItem from "../../dailyTasks/components/TaskItem";
import { Task } from "../../dailyTasks/types/task";
import { CommonTask } from "../types/commonTask";

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

interface CommonTasksScreenProps {
  tasks: CommonTask[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  toggleTask: (id: string) => Promise<boolean>;
  deleteTask: (id: string) => Promise<boolean>;
  reorderTasks: (tasks: CommonTask[]) => Promise<boolean>;
  composerVisible: boolean;
  onAddNote: () => void;
  onEditNote: (task: CommonTask) => void;
}

const LIST_CONTAINER_STYLE = { flex: 1 } as const;
const LIST_CONTENT_STYLE = { flexGrow: 1, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 96 } as const;
const keyExtractor = (item: CommonTask) => item.id;

const GLASS_CARD = {
  backgroundColor: "rgba(235, 241, 237, 0.48)",
  borderColor: "rgba(235, 241, 237, 0.85)",
} as const;

function CommonTasksScreen({ tasks, loading, error, refresh, toggleTask, deleteTask, reorderTasks, composerVisible, onAddNote, onEditNote }: CommonTasksScreenProps) {
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const taskDate = useMemo(() => localDateKey(new Date()), []);
  const greeting = useMemo(() => greetingForHour(new Date().getHours()), []);
  const activeTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((task) => task.completed), [tasks]);
  const removeNote = useCallback((task: CommonTask) => { void deleteTask(task.id); }, [deleteTask]);
  const handleDragEnd = useCallback(({ data, from, to }: { data: CommonTask[]; from: number; to: number }) => {
    if (from === to) return;
    void reorderTasks(data);
  }, [reorderTasks]);
  const toggleCompleted = useCallback(() => {
    setCompletedExpanded((expanded) => !expanded);
  }, []);

  const renderItem = useCallback(({ item, drag, isActive }: RenderItemParams<CommonTask>) => {
    const isLast = activeTasks[activeTasks.length - 1]?.id === item.id;
    return (
      <View
        className={`border-l border-r px-4 ${isLast ? "rounded-b-[22px] border-b pb-2" : ""}`}
        style={{
          backgroundColor: "rgba(235, 241, 237, 0.48)",
          borderColor: "rgba(235, 241, 237, 0.85)",
        }}
      >
        <CommonNoteRow
          task={item}
          date={taskDate}
          onToggleTask={toggleTask}
          onEditTask={onEditNote}
          onDeleteTask={removeNote}
          drag={drag}
          isActive={isActive}
        />
      </View>
    );
  }, [activeTasks, taskDate, toggleTask, onEditNote, removeNote]);

  const pendingCardHeader = useMemo(() => (
    <View
      className="rounded-t-[22px] border-l border-r border-t px-4 pb-2 pt-4"
      style={{
        backgroundColor: "rgba(235, 241, 237, 0.48)",
        borderColor: "rgba(235, 241, 237, 0.85)",
      }}
    >
      <View className="pb-1">
        <Text className="text-[17px] font-extrabold" style={{ color: "#121212" }}>Common tasks</Text>
        <Text className="mt-0.5 text-[11px]" style={{ color: "#50605a" }}>{activeTasks.length} pending</Text>
      </View>
    </View>
  ), [activeTasks.length]);

  const completedFooter = useMemo(() => completedTasks.length ? (
    <View className="mt-3 rounded-[22px] border" style={GLASS_CARD}>
      <Pressable
        onPress={toggleCompleted}
        accessibilityRole="button"
        accessibilityState={{ expanded: completedExpanded }}
        className="flex-row items-center justify-between px-4 py-4"
      >
        <Text className="text-[15px] font-extrabold" style={{ color: "#121212" }}>Completed ({completedTasks.length})</Text>
        {completedExpanded ? <ChevronUp size={20} color="#50605a" strokeWidth={2.2} /> : <ChevronDown size={20} color="#50605a" strokeWidth={2.2} />}
      </Pressable>
      {completedExpanded ? (
        <View className="px-4 pb-2">
          {completedTasks.map((item, index) => (
            <Animated.View
              key={item.id}
              entering={FadeInDown.delay(Math.min(index, 12) * 55).duration(240).easing(Easing.out(Easing.quad))}
            >
              <CommonNoteRow
                task={item}
                date={taskDate}
                onToggleTask={toggleTask}
                onEditTask={onEditNote}
                onDeleteTask={removeNote}
                drag={NOOP}
                isActive={false}
              />
            </Animated.View>
          ))}
        </View>
      ) : null}
    </View>
  ) : undefined, [completedExpanded, completedTasks, onEditNote, removeNote, taskDate, toggleCompleted, toggleTask]);

  const emptyCard = (
    <View className="min-h-[236px] items-center justify-center rounded-[24px] border px-6 py-8" style={GLASS_CARD}>
      <View
        className="mb-3 h-[54px] w-[54px] items-center justify-center rounded-[20px]"
        style={{ backgroundColor: "rgba(185, 202, 190, 0.72)", borderWidth: 1, borderColor: "rgba(235, 241, 237, 0.9)" }}
      >
        {completedTasks.length ? (
          <CheckCircle2 size={28} color="#2d2e2b" strokeWidth={1.8} />
        ) : (
          <ClipboardList size={27} color="#2d2e2b" strokeWidth={1.8} />
        )}
      </View>
      <Text className="text-center text-[17px] font-extrabold" style={{ color: "#121212" }}>
        {completedTasks.length ? "All tasks completed" : "No tasks yet"}
      </Text>
      <Text className="mt-1.5 max-w-[250px] text-center text-[13px] leading-5" style={{ color: "#50605a" }}>
        {completedTasks.length ? "Nice work!" : "Add your to-dos and keep track of them."}
      </Text>
    </View>
  );

  return (
    <View className="flex-1">
      <View className="flex-1">
        <View className="flex-1" pointerEvents={composerVisible ? "none" : "auto"}>
          <ScreenHeader title={greeting} subtitle="A little space for your thoughts." />

          {loading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color="#2d2e2b" />
            </View>
          ) : error ? (
            <View className="flex-1 items-center justify-center px-8">
              <Text className="text-center text-sm" style={{ color: "#2d2e2b" }}>{error}</Text>
              <Pressable className="mt-3 rounded-xl px-4 py-3" style={{ backgroundColor: "#2d2e2b" }} onPress={() => void refresh()}>
                <Text className="text-xs font-bold" style={{ color: "#ebf1ed" }}>Try again</Text>
              </Pressable>
            </View>
          ) : tasks.length === 0 ? (
            <ScrollView style={LIST_CONTAINER_STYLE} contentContainerStyle={LIST_CONTENT_STYLE} showsVerticalScrollIndicator={false}>
              {emptyCard}
            </ScrollView>
          ) : activeTasks.length === 0 ? (
            <ScrollView style={LIST_CONTAINER_STYLE} contentContainerStyle={LIST_CONTENT_STYLE} showsVerticalScrollIndicator={false}>
              {emptyCard}
              {completedFooter}
            </ScrollView>
          ) : (
            <DraggableFlatList
              data={activeTasks}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              onDragEnd={handleDragEnd}
              activationDistance={8}
              ListHeaderComponent={pendingCardHeader}
              ListFooterComponent={completedFooter}
              containerStyle={LIST_CONTAINER_STYLE}
              contentContainerStyle={LIST_CONTENT_STYLE}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            />
          )}
        </View>

        {!composerVisible ? (
          <Pressable
            onPress={onAddNote}
            accessibilityRole="button"
            accessibilityLabel="Add a task"
            className="absolute bottom-4 right-5 h-14 w-14 items-center justify-center rounded-2xl active:scale-95"
            style={{
              backgroundColor: "#2d2e2b",
              borderWidth: 1,
              borderColor: "rgba(235, 241, 237, 0.35)",
              shadowColor: "#121212",
              shadowOpacity: 0.25,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 5 },
              elevation: 6,
            }}
          >
            <Plus size={24} color="#ebf1ed" strokeWidth={2.5} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default memo(CommonTasksScreen);

const NOOP = () => undefined;

interface CommonNoteRowProps {
  task: CommonTask;
  date: string;
  onToggleTask: (id: string) => Promise<boolean>;
  onEditTask: (task: CommonTask) => void;
  onDeleteTask: (task: CommonTask) => void;
  drag: () => void;
  isActive: boolean;
}

const CommonNoteRow = memo(function CommonNoteRow({ task: commonTask, date, onToggleTask, onEditTask, onDeleteTask, drag, isActive }: CommonNoteRowProps) {
  const { id, title, completed, completedAt, position, createdAt, updatedAt } = commonTask;
  const task = useMemo<Task>(() => ({ id, title, completed, position, createdAt, updatedAt, date, completedAt }), [id, title, completed, completedAt, position, createdAt, updatedAt, date]);
  const toggle = useCallback(() => { void onToggleTask(id); }, [onToggleTask, id]);
  const edit = useCallback(() => onEditTask(commonTask), [onEditTask, commonTask]);
  const remove = useCallback(() => onDeleteTask(commonTask), [onDeleteTask, commonTask]);
  return <TaskItem task={task} onToggle={toggle} onEdit={edit} onDelete={remove} drag={drag} isActive={isActive} showDivider={false} largeText showCompletedDate={completed} />;
});
