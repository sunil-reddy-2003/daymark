export type RepeatFrequency = "none" | "daily" | "custom";

/** Weekday numbers follow JavaScript Date.getDay(): 0 = Sun, 1 = Mon, ..., 6 = Sat */
export interface TaskRepeatRule {
  frequency: RepeatFrequency;
  startDate: string; // Local YYYY-MM-DD
  endDate: string;   // Local YYYY-MM-DD
  weekdays: number[];
}

export interface Task {
  id: string;
  date: string;
  title: string;
  completed: boolean;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  /** Present when this occurrence belongs to a recurring task series. */
  repeatSeriesId?: string | null;
  /** Repeat configuration copied from the owning series for editing. */
  repeatRule?: TaskRepeatRule | null;
}

export interface CreateTaskDTO {
  date: string;
  title: string;
  repeatRule?: TaskRepeatRule | null;
}

export interface UpdateTaskDTO {
  id: string;
  title: string;
  repeatRule?: TaskRepeatRule | null;
}
