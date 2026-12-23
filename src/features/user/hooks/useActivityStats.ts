import { useCallback, useMemo, useState } from "react";
import { getCommonTasksActivitySummary } from "../../commonTasks/data/commonTasks";
import { getDailyTasksActivitySummary } from "../../dailyTasks/data/dailyTasks";
import { getGoalsActivitySummary } from "../../countdownGoals/data/goals";
import { getStreaksActivitySummary } from "../../countdownGoals/data/streaks";
import { DetailedActivityStats } from "../types/user";

function readLiveDetailedStats(ownerId: string): DetailedActivityStats {
  return {
    dailyTasks: getDailyTasksActivitySummary(ownerId),
    commonTasks: getCommonTasksActivitySummary(ownerId),
    goals: getGoalsActivitySummary(ownerId),
    streaks: getStreaksActivitySummary(ownerId),
    // Diary persistence is not implemented yet (pending encryption design).
    diary: { totalEntries: 0, recent: [] },
  };
}

export function useActivityStats(ownerId: string, refreshKey: number) {
  const [tick, setTick] = useState(0);

  const details = useMemo(() => {
    void refreshKey;
    void tick;
    return readLiveDetailedStats(ownerId);
  }, [ownerId, refreshKey, tick]);

  const refresh = useCallback(() => {
    setTick((prev) => prev + 1);
  }, []);

  return { details, refresh };
}
