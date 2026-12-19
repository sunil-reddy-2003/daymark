import React, { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Dimensions, LayoutChangeEvent, Pressable, ScrollView, Text, View } from "react-native";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";
import Animated, { Easing, FadeInDown } from "react-native-reanimated";
import { ChevronDown, ChevronUp, Plus } from "lucide-react-native";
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
const LIST_CONTENT_STYLE = { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 84 } as const;
const keyExtractor = (item: CommonTask) => item.id;

function CommonTasksScreen({ tasks, loading, error, refresh, toggleTask, deleteTask, reorderTasks, composerVisible, onAddNote, onEditNote }: CommonTasksScreenProps) {
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [scrollAreaHeight, setScrollAreaHeight] = useState(() => Math.round(Dimensions.get("window").height * 0.72));
  const taskDate = useMemo(() => localDateKey(new Date()), []);
  const greeting = useMemo(() => greetingForHour(new Date().getHours()), []);
  const activeTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((task) => task.completed), [tasks]);
  const removeNote = useCallback((task: CommonTask) => { void deleteTask(task.id); }, [deleteTask]);
  const handleDragEnd = useCallback(({ data, from, to }: { data: CommonTask[]; from: number; to: number }) => {
    if (from === to) return;
    void reorderTasks(data);
  }, [reorderTasks]);
  const handleScrollLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    if (nextHeight > 0) {
      setScrollAreaHeight((current) => (current === nextHeight ? current : nextHeight));
    }
  }, []);
  const toggleCompleted = useCallback(() => {
    setCompletedExpanded((expanded) => !expanded);
  }, []);
  const renderItem = useCallback(({ item, drag, isActive }: RenderItemParams<CommonTask>) => <CommonNoteRow task={item} date={taskDate} onToggleTask={toggleTask} onEditTask={onEditNote} onDeleteTask={removeNote} drag={drag} isActive={isActive} />, [taskDate, toggleTask, onEditNote, removeNote]);
  const completedFooter = useMemo(() => completedTasks.length ? <View>
    <View className={activeTasks.length ? "pt-4" : "pt-0"}>
      <Pressable onPress={toggleCompleted} accessibilityRole="button" accessibilityState={{ expanded: completedExpanded }} className="flex-row items-center justify-between py-4">
        <Text className="text-[15px] font-bold text-muted">Completed · {completedTasks.length}</Text>
        {completedExpanded ? <ChevronUp size={21} color="#75858A" strokeWidth={2.2} /> : <ChevronDown size={21} color="#75858A" strokeWidth={2.2} />}
      </Pressable>
      {completedExpanded ? completedTasks.map((item, index) => (
        <Animated.View
          key={item.id}
          entering={FadeInDown.delay(Math.min(index, 12) * 55).duration(240).easing(Easing.out(Easing.quad))}
        >
          <CommonNoteRow task={item} date={taskDate} onToggleTask={toggleTask} onEditTask={onEditNote} onDeleteTask={removeNote} drag={NOOP} isActive={false} />
        </Animated.View>
      )) : null}
    </View>
  </View> : undefined, [activeTasks.length, completedExpanded, completedTasks, onEditNote, removeNote, taskDate, toggleCompleted, toggleTask]);
  const completedOnlyMessageStyle = useMemo(() => ({
    height: Math.round(scrollAreaHeight * 0.50),
    alignItems: "center" as const,
    justifyContent: "center" as const,
    paddingHorizontal: 32,
  }), [scrollAreaHeight]);
  const completedOnlyLayout = <ScrollView style={LIST_CONTAINER_STYLE} contentContainerStyle={LIST_CONTENT_STYLE} onLayout={handleScrollLayout} showsVerticalScrollIndicator={false}>
    <View style={completedOnlyMessageStyle}>
      <Text className="text-center text-[17px] leading-7 text-muted">You’re all caught up for now.</Text>
    </View>
    {completedFooter}
  </ScrollView>;

  return <View className="flex-1 bg-canvas">
    <View className="flex-1">
      <View className="flex-1" pointerEvents={composerVisible ? "none" : "auto"}>
        <ScreenHeader title={greeting} subtitle="A little space for your thoughts." />

        {loading ? <View className="flex-1 items-center justify-center"><ActivityIndicator color="#203D43" /></View> : error ? <View className="flex-1 items-center justify-center px-8"><Text className="text-center text-sm text-muted">{error}</Text><Pressable className="mt-3 rounded-xl bg-emerald px-4 py-3" onPress={() => void refresh()}><Text className="text-xs font-bold text-leaf">Try again</Text></Pressable></View> : tasks.length === 0 ? <View className="flex-1 items-center justify-center px-8"><Text className="text-center text-[17px] leading-7 text-muted">Add your first note and give today a place to begin.</Text></View> : activeTasks.length === 0 ? completedOnlyLayout : <DraggableFlatList
          data={activeTasks}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          onDragEnd={handleDragEnd}
          activationDistance={8}
          ListFooterComponent={completedFooter}
          containerStyle={LIST_CONTAINER_STYLE}
          contentContainerStyle={LIST_CONTENT_STYLE}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />}
      </View>

      {!composerVisible ? <Pressable onPress={onAddNote} accessibilityRole="button" accessibilityLabel="Add a note" className="absolute bottom-4 right-5 h-14 w-14 items-center justify-center rounded-2xl bg-emerald shadow-lg active:scale-95">
        <Plus size={24} color="#CDFF9B" strokeWidth={2.5} />
      </Pressable> : null}
    </View>
  </View>;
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
  const { id, title, completed, position, createdAt, updatedAt } = commonTask;
  const task = useMemo<Task>(() => ({ id, title, completed, position, createdAt, updatedAt, date, completedAt: null }), [id, title, completed, position, createdAt, updatedAt, date]);
  const toggle = useCallback(() => { void onToggleTask(id); }, [onToggleTask, id]);
  const edit = useCallback(() => onEditTask(commonTask), [onEditTask, commonTask]);
  const remove = useCallback(() => onDeleteTask(commonTask), [onDeleteTask, commonTask]);
  return <TaskItem task={task} onToggle={toggle} onEdit={edit} onDelete={remove} drag={drag} isActive={isActive} showDivider={false} largeText />;
});
