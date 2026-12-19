import { useCallback, useEffect, useState } from "react";
import {
  checkInStreak,
  createStreak,
  deleteStreak,
  listStreaks,
  reconcileMissedStreaks,
  updateStreak,
} from "../data/streaks";
import { StreakGoal } from "../types/goal";

export function useStreaks() {
  const [streaks, setStreaks] = useState<StreakGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      await reconcileMissedStreaks();
      setStreaks(await listStreaks());
    } catch (cause) {
      console.error("Failed to load streak goals:", cause);
      setError("Unable to load streak goals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const request = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(request);
  }, [refresh]);

  const run = useCallback(async (operation: () => Promise<unknown>) => {
    try {
      await operation();
      await refresh();
    } catch (cause) {
      console.error("Streak action failed:", cause);
      setError(cause instanceof Error ? cause.message : "Unable to update streak goal.");
    }
  }, [refresh]);

  return {
    streaks,
    loading,
    error,
    refresh,
    addStreak: (name: string) => run(() => createStreak(name)),
    editStreak: (id: string, name: string) => run(() => updateStreak(id, name)),
    checkIn: (id: string) => run(() => checkInStreak(id)),
    removeStreak: (id: string) => run(() => deleteStreak(id)),
  };
}
