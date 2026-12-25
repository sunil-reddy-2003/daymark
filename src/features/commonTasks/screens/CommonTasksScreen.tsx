import React, { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import { CheckCircle2, ClipboardList, Plus } from "lucide-react-native";
import CompletedHeaderBar from "../../../components/CompletedHeaderBar";
import ScreenHeader from "../../../components/ScreenHeader";
import { useTheme } from "../../../theme/useTheme";
import { hexToRgba } from "../../../theme/themes";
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

function CommonTasksScreen({ tasks, loading, error, refresh, toggleTask, deleteTask, reorderTasks, composerVisible, onAddNote, onEditNote }: CommonTasksScreenProps) {
  const theme = useTheme();
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const glassCardStyle = useMemo(() => ({
    backgroundColor: theme.cardBg,
    borderColor: theme.cardBorder,
  }), [theme.cardBg, theme.cardBorder]);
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
        style={glassCardStyle}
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
  }, [activeTasks, glassCardStyle, taskDate, toggleTask, onEditNote, removeNote]);

  const pendingCardHeader = useMemo(() => (
    <View
      className="rounded-t-[22px] border-l border-r border-t px-4 pb-2 pt-4"
      style={glassCardStyle}
    >
      <View className="pb-1">
        <Text className="text-[17px] font-extrabold" style={{ color: theme.ink }}>Common tasks</Text>
        <Text className="mt-0.5 text-[11px]" style={{ color: theme.muted }}>{activeTasks.length} pending</Text>
      </View>
    </View>
  ), [activeTasks.length, glassCardStyle, theme.ink, theme.muted]);

  const completedFooter = useMemo(() => completedTasks.length ? (
    <View className="mt-3 overflow-hidden rounded-[22px] border" style={glassCardStyle}>
      <CompletedHeaderBar
        count={completedTasks.length}
        expanded={completedExpanded}
        onPress={toggleCompleted}
      />
      {completedExpanded ? (
        <View className="px-4 pb-2">
          {completedTasks.map((item) => (
            <CommonNoteRow
              key={item.id}
              task={item}
              date={taskDate}
              onToggleTask={toggleTask}
              onEditTask={onEditNote}
              onDeleteTask={removeNote}
              drag={NOOP}
              isActive={false}
            />
          ))}
        </View>
      ) : null}
    </View>
  ) : undefined, [completedExpanded, completedTasks, glassCardStyle, onEditNote, removeNote, taskDate, toggleCompleted, toggleTask]);

  const emptyCard = (
    <View className="min-h-[236px] items-center justify-center rounded-[24px] border px-6 py-8" style={glassCardStyle}>
      <View
        className="mb-3 h-[54px] w-[54px] items-center justify-center rounded-[20px]"
        style={{ backgroundColor: hexToRgba(theme.mid, 0.72), borderWidth: 1, borderColor: hexToRgba(theme.surface, 0.9) }}
      >
        {completedTasks.length ? (
          <CheckCircle2 size={28} color={theme.charcoal} strokeWidth={1.8} />
        ) : (
          <ClipboardList size={27} color={theme.charcoal} strokeWidth={1.8} />
        )}
      </View>
      <Text className="text-center text-[17px] font-extrabold" style={{ color: theme.ink }}>
        {completedTasks.length ? "All tasks completed" : "No tasks yet"}
      </Text>
      <Text className="mt-1.5 max-w-[250px] text-center text-[13px] leading-5" style={{ color: theme.muted }}>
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
              <ActivityIndicator color={theme.charcoal} />
            </View>
          ) : error ? (
            <View className="flex-1 items-center justify-center px-8">
              <Text className="text-center text-sm" style={{ color: theme.charcoal }}>{error}</Text>
              <Pressable className="mt-3 rounded-xl px-4 py-3" style={{ backgroundColor: theme.charcoal }} onPress={() => void refresh()}>
                <Text className="text-xs font-bold" style={{ color: theme.surface }}>Try again</Text>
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
            className="absolute right-5 h-14 w-14 items-center justify-center rounded-2xl active:scale-95"
            style={{
              bottom: 108,
              backgroundColor: theme.charcoal,
              borderWidth: 1,
              borderColor: hexToRgba(theme.surface, 0.35),
              shadowColor: theme.ink,
              shadowOpacity: 0.25,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 5 },
              elevation: 6,
            }}
          >
            <Plus size={24} color={theme.surface} strokeWidth={2.5} />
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
