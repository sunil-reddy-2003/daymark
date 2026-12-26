import { useCallback, useEffect, useState } from "react";
import {
  createCommonTask,
  deleteCommonTask,
  listCommonTasks,
  reorderCommonTasks,
  toggleCommonTask,
  updateCommonTask,
} from "../data/commonTasks";
import { CommonTask } from "../types/commonTask";

export function useCommonTasks() {
  const [tasks, setTasks] = useState<CommonTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setTasks(await listCommonTasks());
    } catch (cause) {
      console.error("Failed to load common tasks:", cause);
      setError("Unable to load common tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const request = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(request);
  }, [refresh]);

  const run = useCallback(async (operation: () => Promise<void>, message: string): Promise<boolean> => {
    try {
      await operation();
      await refresh();
      return true;
    } catch (cause) {
      console.error(message, cause);
      setError(message);
      return false;
    }
  }, [refresh]);

  const reorderTasks = useCallback(async (ordered: CommonTask[]) => {
    // Commit the gesture result immediately. Persistence intentionally does not
    // call refresh(), so the list and its mounted rows remain undisturbed.
    setTasks((current) => {
      const nextPosition = new Map(ordered.map((task, index) => [task.id, index]));
      return current.map((task) => {
        const position = nextPosition.get(task.id);
        return position === undefined || position === task.position ? task : { ...task, position };
      }).sort((a, b) => Number(a.completed) - Number(b.completed) || a.position - b.position);
    });

    try {
      await reorderCommonTasks(ordered);
      return true;
    } catch (cause) {
      console.error("Unable to save common task order:", cause);
      // Keep the visible order. A later normal fetch will reconcile any failed write.
      return false;
    }
  }, []);

  const addTask = useCallback((title: string) => run(async () => { await createCommonTask(title); }, "Unable to add common task."), [run]);
  const updateTask = useCallback((id: string, title: string) => run(() => updateCommonTask(id, title), "Unable to update common task."), [run]);
  const toggleTask = useCallback((id: string) => run(() => toggleCommonTask(id), "Unable to update common task status."), [run]);
  const deleteTask = useCallback((id: string) => run(() => deleteCommonTask(id), "Unable to delete common task."), [run]);

  return { tasks, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, reorderTasks };
}
