import { useCallback, useRef, useState } from "react";
import {
  createDailyTask,
  deleteDailyTask,
  DeletedTaskSnapshot,
  listDailyTasks,
  listDailyTasksSync,
  reorderDailyTasks,
  restoreDailyTask,
  toggleDailyTask,
  updateDailyTask,
} from "../data/dailyTasks";
import { Task, TaskRepeatRule } from "../types/task";

function byPosition(tasks: Task[]): Task[] {
  return tasks.slice().sort((a, b) => a.position - b.position);
}

export function useDailyTasks(date: string) {
  const [tasks, setTasks] = useState<Task[]>(() => listDailyTasksSync(date));
  const [loadedDate, setLoadedDate] = useState(date);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  // Read synchronously from the in-memory store on date change so swiping
  // never flashes "No tasks yet" or a spinner before showing actual tasks.
  if (loadedDate !== date) {
    setLoadedDate(date);
    setTasks(listDailyTasksSync(date));
    setError(null);
    setLoading(false);
  }

  const refresh = useCallback(async (targetDate: string = date) => {
    const request = ++latestRequest.current;
    try {
      setError(null);
      const next = await listDailyTasks(targetDate);
      if (request === latestRequest.current) {
        setLoadedDate(targetDate);
        setTasks(next);
      }
    } catch (cause) {
      console.error("Failed to load daily tasks:", cause);
      if (request === latestRequest.current) setError("Unable to load tasks.");
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [date]);

  const addTask = async (title: string, repeatRule?: TaskRepeatRule | null) => {
    try {
      const created = await createDailyTask(date, title, repeatRule);
      if (created) {
        setTasks((current) => byPosition([...current.filter((item) => item.id !== created.id), created]));
      }
      setError(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to add task.";
      console.error("Failed to add daily task:", cause);
      setError(message);
    }
  };

  const updateTask = async (id: string, title: string, repeatRule?: TaskRepeatRule | null) => {
    try {
      const updated = await updateDailyTask(id, date, title, repeatRule);
      setTasks((current) => {
        const remaining = current.filter((task) => task.id !== id);
        if (!updated) return byPosition(remaining);
        return byPosition([...remaining.filter((task) => task.id !== updated.id), updated]);
      });
      setError(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to update task.";
      console.error("Failed to update daily task:", cause);
      setError(message);
    }
  };

  const toggleTask = async (id: string) => {
    try {
      const updated = await toggleDailyTask(id, date);
      if (updated) {
        setTasks((current) => byPosition(current.map((task) => task.id === id ? updated : task)));
      }
      setError(null);
    } catch (cause) {
      console.error("Failed to toggle daily task:", cause);
      setError("Unable to update task status.");
    }
  };

  const deleteTask = async (id: string): Promise<DeletedTaskSnapshot | null> => {
    try {
      const removed = await deleteDailyTask(id, date);
      if (removed) setTasks((current) => current.filter((task) => task.id !== id));
      setError(null);
      return removed;
    } catch (cause) {
      console.error("Failed to delete daily task:", cause);
      setError("Unable to delete task.");
      return null;
    }
  };

  const restoreTask = async (snapshot: DeletedTaskSnapshot) => {
    try {
      await restoreDailyTask(snapshot);
      setTasks(listDailyTasksSync(date));
      setError(null);
    } catch (cause) {
      console.error("Failed to restore daily task:", cause);
      setError("Unable to undo deletion.");
    }
  };

  const reorderTasks = async (orderedTasks: Task[]) => {
    try {
      await reorderDailyTasks(date, orderedTasks);
      const positions = new Map(orderedTasks.map((task, index) => [task.id, index]));
      setTasks((current) => byPosition(current.map((task) => {
        const position = positions.get(task.id);
        return position === undefined ? task : { ...task, position };
      })));
      setError(null);
    } catch (cause) {
      console.error("Failed to reorder daily tasks:", cause);
      setError("Unable to reorder tasks.");
    }
  };

  return { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, reorderTasks };
}
