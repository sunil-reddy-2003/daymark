import { useCallback, useEffect, useRef, useState } from "react";
import { createDailyTask, deleteDailyTask, listDailyTasks, reorderDailyTasks, restoreDailyTask, toggleDailyTask, updateDailyTask } from "../data/dailyTasks";
import { Task } from "../types/task";

function byPosition(tasks: Task[]): Task[] {
  return tasks.slice().sort((a, b) => a.position - b.position);
}

export function useDailyTasks(date: string) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const refresh = useCallback(async (targetDate: string = date) => {
    const request = ++latestRequest.current;
    try {
      setError(null);
      const next = await listDailyTasks(targetDate);
      if (request === latestRequest.current) setTasks(next);
    } catch (cause) {
      console.error("Failed to load temporary daily tasks:", cause);
      if (request === latestRequest.current) setError("Unable to load tasks.");
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    const request = setTimeout(() => { setLoading(true); void refresh(); }, 0);
    return () => clearTimeout(request);
  }, [refresh]);

  const addTask = async (title: string) => {
    try {
      const created = await createDailyTask(date, title);
      setTasks((current) => byPosition([...current, created]));
      setError(null);
    } catch (cause) {
      console.error("Failed to add temporary daily task:", cause);
      setError("Unable to add task.");
    }
  };

  const updateTask = async (id: string, title: string) => {
    try {
      const updated = await updateDailyTask(id, date, title);
      if (updated) setTasks((current) => current.map((task) => task.id === id ? updated : task));
      setError(null);
    } catch (cause) {
      console.error("Failed to update temporary daily task:", cause);
      setError("Unable to update task.");
    }
  };

  const toggleTask = async (id: string) => {
    try {
      const updated = await toggleDailyTask(id, date);
      if (updated) setTasks((current) => byPosition(current.map((task) => task.id === id ? updated : task)));
      setError(null);
    } catch (cause) {
      console.error("Failed to toggle temporary daily task:", cause);
      setError("Unable to update task status.");
    }
  };

  const deleteTask = async (id: string): Promise<Task | null> => {
    try {
      const removed = await deleteDailyTask(id, date);
      if (removed) setTasks((current) => current.filter((task) => task.id !== id));
      setError(null);
      return removed;
    } catch (cause) {
      console.error("Failed to delete temporary daily task:", cause);
      setError("Unable to delete task.");
      return null;
    }
  };

  const restoreTask = async (task: Task) => {
    try {
      await restoreDailyTask(task);
      setTasks((current) => byPosition(current.some((item) => item.id === task.id) ? current : [...current, task]));
      setError(null);
    } catch (cause) {
      console.error("Failed to restore temporary daily task:", cause);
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
      console.error("Failed to reorder temporary daily tasks:", cause);
      setError("Unable to reorder tasks.");
    }
  };

  return { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, reorderTasks };
}
