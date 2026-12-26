import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { TextLayoutEvent } from "react-native";
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Check, Repeat, Trash2 } from "lucide-react-native";
import { Task } from "../types/task";
import { useTheme } from "../../../theme/useTheme";
import { hexToRgba } from "../../../theme/themes";

interface StrikeLine {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TaskItemProps {
  task: Task;
  onToggle: (id: string) => void;
  onPendingCompleteChange?: (id: string, pending: boolean) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  drag: () => void;
  isActive: boolean;
  showDivider?: boolean;
  largeText?: boolean;
  showCompletedDate?: boolean;
  readOnly?: boolean;
}

const STRIKE_DRAW_DURATION_MS = 340;
const COMPLETE_STRIKE_DELAY_MS = 500;

function AnimatedStrikeBar({ line, progress, color }: { line: StrikeLine; progress: SharedValue<number>; color: string }) {
  const animatedStyle = useAnimatedStyle(() => ({
    width: line.width * progress.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: line.x,
          top: line.y + line.height * 0.52,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

function TaskItem({ task, onToggle, onPendingCompleteChange, onEdit, onDelete, drag, isActive, showDivider = true, largeText = false, showCompletedDate = false, readOnly = false }: TaskItemProps) {
  const theme = useTheme();
  const [titleLines, setTitleLines] = useState<StrikeLine[]>([]);
  const [pendingComplete, setPendingComplete] = useState(false);
  const strikeProgress = useSharedValue(task.completed ? 1 : 0);
  const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPendingRef = useRef(onPendingCompleteChange);
  onPendingRef.current = onPendingCompleteChange;

  useEffect(() => {
    if (task.completed) {
      strikeProgress.value = 1;
    } else if (!pendingComplete) {
      strikeProgress.value = 0;
    }
  }, [pendingComplete, strikeProgress, task.completed]);

  useEffect(() => {
    return () => {
      if (completeTimer.current) {
        clearTimeout(completeTimer.current);
        onPendingRef.current?.(task.id, false);
      }
    };
  }, [task.id]);

  const handleTogglePress = useCallback(() => {
    if (task.completed) {
      onToggle(task.id);
      return;
    }
    if (pendingComplete) {
      if (completeTimer.current) {
        clearTimeout(completeTimer.current);
        completeTimer.current = null;
      }
      setPendingComplete(false);
      onPendingCompleteChange?.(task.id, false);
      strikeProgress.value = 0;
      return;
    }
    setPendingComplete(true);
    onPendingCompleteChange?.(task.id, true);
    strikeProgress.value = 0;
    strikeProgress.value = withTiming(1, {
      duration: STRIKE_DRAW_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    });
    completeTimer.current = setTimeout(() => {
      completeTimer.current = null;
      setPendingComplete(false);
      onPendingCompleteChange?.(task.id, false);
      onToggle(task.id);
    }, COMPLETE_STRIKE_DELAY_MS);
  }, [onPendingCompleteChange, onToggle, pendingComplete, strikeProgress, task.completed, task.id]);

  const completedAtDate = task.completedAt ? new Date(task.completedAt) : null;
  const completedTimestamp = completedAtDate
    ? `${completedAtDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${completedAtDate.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}`
    : null;
  const handleTitleLayout = useCallback((event: TextLayoutEvent) => {
    setTitleLines(event.nativeEvent.lines);
  }, []);

  const visuallyCompleted = task.completed || pendingComplete;
  const showCustomStrike = visuallyCompleted && titleLines.length > 0;

  return <Pressable onLongPress={readOnly ? undefined : drag} delayLongPress={220} accessible={false} className={`min-h-[62px] flex-row items-center ${showDivider ? "border-b" : ""} py-2.5`} style={[showDivider ? { borderBottomColor: theme.mid } : null, isActive ? { backgroundColor: hexToRgba(theme.mid, 0.35) } : null]}>
    <Pressable disabled={readOnly} onPress={handleTogglePress} onLongPress={readOnly ? undefined : drag} delayLongPress={220} accessibilityRole="checkbox" accessibilityState={{ checked: visuallyCompleted, disabled: readOnly }} accessibilityLabel={`${visuallyCompleted ? "Completed" : "Pending"} ${task.title}`} hitSlop={8} className="mr-3 h-[23px] w-[23px] items-center justify-center rounded-full border-2" style={visuallyCompleted ? { borderColor: theme.charcoal, backgroundColor: theme.charcoal } : { borderColor: theme.slate, backgroundColor: "transparent", opacity: readOnly ? 0.6 : 1 }}>
      {visuallyCompleted ? <Check size={13} color={theme.surface} strokeWidth={3} /> : null}
    </Pressable>
    <Pressable disabled={readOnly} className="min-h-10 min-w-0 flex-1 justify-center py-2" onPress={() => onEdit(task)} onLongPress={readOnly ? undefined : drag} delayLongPress={220} accessibilityRole={readOnly ? "text" : "button"} accessibilityLabel={readOnly ? task.title : `Edit ${task.title}`}>
      <View className="relative self-start">
        <Text
          onTextLayout={handleTitleLayout}
          className={`${largeText ? "text-[18px] leading-7" : "text-[15px] leading-6"} font-medium ${visuallyCompleted && !showCustomStrike ? "line-through" : ""}`}
          style={{ color: visuallyCompleted ? theme.muted : theme.ink }}
        >
          {task.title}
        </Text>
        {showCustomStrike ? titleLines.map((line, index) => (
          <AnimatedStrikeBar key={index} line={line} progress={strikeProgress} color={theme.muted} />
        )) : null}
      </View>
      {task.repeatSeriesId ? (
        <View className="mt-0.5 flex-row items-center gap-1">
          <Repeat size={11} color={theme.muted} strokeWidth={2.2} />
          <Text className="text-[10.5px] font-semibold" style={{ color: theme.muted }}>
            {task.repeatRule?.frequency === "custom" ? "Custom repeat" : "Repeats daily"}
          </Text>
        </View>
      ) : null}
      {showCompletedDate && completedTimestamp ? <Text className="mt-0.5 text-[11px] font-medium" style={{ color: theme.muted }}>Completed on {completedTimestamp}</Text> : null}
    </Pressable>
    {!readOnly ? (
      <Pressable onPress={() => onDelete(task)} onLongPress={drag} delayLongPress={220} accessibilityRole="button" accessibilityLabel={`Delete ${task.title}`} hitSlop={8} className="ml-2 h-10 w-10 items-center justify-center rounded-xl active:opacity-70">
        <Trash2 size={17} color={theme.muted} strokeWidth={1.8} />
      </Pressable>
    ) : null}
  </Pressable>;
}

export default memo(TaskItem);
