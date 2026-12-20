import React, { memo, useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { TextLayoutEvent } from "react-native";
import { Check, Trash2 } from "lucide-react-native";
import { Task } from "../types/task";

interface StrikeLine {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TaskItemProps {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  drag: () => void;
  isActive: boolean;
  showDivider?: boolean;
  largeText?: boolean;
  showCompletedDate?: boolean;
}

function TaskItem({ task, onToggle, onEdit, onDelete, drag, isActive, showDivider = true, largeText = false, showCompletedDate = false }: TaskItemProps) {
  const [titleLines, setTitleLines] = useState<StrikeLine[]>([]);
  const completedAtDate = task.completedAt ? new Date(task.completedAt) : null;
  const completedTimestamp = completedAtDate
    ? `${completedAtDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${completedAtDate.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}`
    : null;
  const handleTitleLayout = useCallback((event: TextLayoutEvent) => {
    setTitleLines(event.nativeEvent.lines);
  }, []);
  const showCustomStrike = task.completed && titleLines.length > 0;
  return <Pressable onLongPress={drag} delayLongPress={220} accessible={false} className={`min-h-[62px] flex-row items-center ${showDivider ? "border-b border-[#b9cabe]" : ""} py-2.5`} style={isActive ? { backgroundColor: "rgba(185, 202, 190, 0.35)" } : undefined}>
    <Pressable onPress={() => onToggle(task.id)} onLongPress={drag} delayLongPress={220} accessibilityRole="checkbox" accessibilityState={{ checked: task.completed }} accessibilityLabel={`${task.completed ? "Mark incomplete" : "Complete"} ${task.title}`} hitSlop={8} className="mr-3 h-[23px] w-[23px] items-center justify-center rounded-full border-2" style={task.completed ? { borderColor: "#2d2e2b", backgroundColor: "#2d2e2b" } : { borderColor: "#81938a", backgroundColor: "transparent" }}>
      {task.completed ? <Check size={13} color="#ebf1ed" strokeWidth={3} /> : null}
    </Pressable>
    <Pressable className="min-h-10 min-w-0 flex-1 justify-center py-2" onPress={() => onEdit(task)} onLongPress={drag} delayLongPress={220} accessibilityRole="button" accessibilityLabel={`Edit ${task.title}`}>
      <View className="relative self-start">
        <Text
          onTextLayout={task.completed ? handleTitleLayout : undefined}
          className={`${largeText ? "text-[18px] leading-7" : "text-[15px] leading-6"} font-medium ${task.completed && !showCustomStrike ? "line-through" : ""}`}
          style={{ color: task.completed ? "#50605a" : "#121212" }}
        >
          {task.title}
        </Text>
        {showCustomStrike ? titleLines.map((line, index) => (
          <View
            key={index}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: line.x,
              width: line.width,
              top: line.y + line.height * 0.52,
              height: 2,
              borderRadius: 1,
              backgroundColor: "#50605a",
            }}
          />
        )) : null}
      </View>
      {showCompletedDate && completedTimestamp ? <Text className="mt-0.5 text-[11px] font-medium" style={{ color: "#50605a" }}>Completed on {completedTimestamp}</Text> : null}
    </Pressable>
    <Pressable onPress={() => onDelete(task)} onLongPress={drag} delayLongPress={220} accessibilityRole="button" accessibilityLabel={`Delete ${task.title}`} hitSlop={8} className="ml-2 h-10 w-10 items-center justify-center rounded-xl active:opacity-70">
      <Trash2 size={17} color="#50605a" strokeWidth={1.8} />
    </Pressable>
  </Pressable>;
}

export default memo(TaskItem);
