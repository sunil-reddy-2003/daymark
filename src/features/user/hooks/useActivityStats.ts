import { useCallback, useMemo, useState } from "react";
import { getCommonTasksCompletedCount } from "../../commonTasks/data/commonTasks";
import { getDailyTasksCompletedCount } from "../../dailyTasks/data/dailyTasks";
import { getCompletedGoalsCount } from "../../countdownGoals/data/goals";
import { getBestStreakCount } from "../../countdownGoals/data/streaks";
import { ActivityStats } from "../types/user";

function readLiveStats(ownerId: string): ActivityStats {
  return {
    totalTasksCompleted:
      getDailyTasksCompletedCount(ownerId) + getCommonTasksCompletedCount(ownerId),
    currentStreak: getBestStreakCount(ownerId),
    goalsAchieved: getCompletedGoalsCount(ownerId),
    // Diary persistence is not implemented yet (pending encryption design).
    totalDiaryEntries: 0,
  };
}

export function useActivityStats(ownerId: string, refreshKey: number) {
  const [tick, setTick] = useState(0);

  const stats = useMemo(() => {
    void refreshKey;
    void tick;
    return readLiveStats(ownerId);
  }, [ownerId, refreshKey, tick]);

  const refresh = useCallback(() => {
    setTick((prev) => prev + 1);
  }, []);

  return { stats, refresh };
}
