import { useCallback, useEffect, useState } from "react";
import { completeElapsedGoals, createGoal, deleteGoal, listGoals, pauseGoal, resumeGoal, updateGoal } from "../data/goals";
import { CountdownGoal } from "../types/goal";

export function useGoals() {
  const [goals, setGoals] = useState<CountdownGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      setError(null);
      await completeElapsedGoals();
      setGoals(await listGoals());
    } catch (cause) {
      console.error("Failed to load goals:", cause);
      setError("Unable to load goals.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const request = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(request);
  }, [refresh]);
  const run = async (operation: () => Promise<void>) => {
    try { await operation(); await refresh(); }
    catch (cause) { console.error("Goal action failed:", cause); setError(cause instanceof Error ? cause.message : "Unable to update goal."); }
  };
  return {
    goals, loading, error, refresh,
    addGoal: (name: string, days: number) => run(() => createGoal(name, days)),
    editGoal: (id: string, name: string) => run(() => updateGoal(id, name)),
    pause: (goal: CountdownGoal) => run(() => pauseGoal(goal)),
    resume: (goal: CountdownGoal) => run(() => resumeGoal(goal)),
    remove: (id: string) => run(() => deleteGoal(id)),
  };
}
