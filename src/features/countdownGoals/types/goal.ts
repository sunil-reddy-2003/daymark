export type GoalStatus = "active" | "paused" | "completed";

export interface CountdownGoal {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: GoalStatus;
  pausedRemainingDays: number | null;
  pausedSince: string | null;
  remainingDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface StreakGoal {
  id: string;
  name: string;
  streak: number;
  lastCheckInDate: string | null;
  checkedInToday: boolean;
  createdAt: string;
  updatedAt: string;
}
