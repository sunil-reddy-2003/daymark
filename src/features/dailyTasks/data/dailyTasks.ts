import { Task, TaskRepeatRule } from "../types/task";

interface RecurringTaskSeries {
  id: string;
  title: string;
  position: number;
  repeatRule: TaskRepeatRule;
  completionsByDate: Record<string, { completedAt: string }>;
  positionByDate: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface DeletedTaskSnapshot {
  task: Task;
  series?: RecurringTaskSeries | null;
}

// Temporary in-memory store partitioned by ownerId. All daily tasks and recurring series
// are discarded when the app process ends.
const tasksByOwner = new Map<string, Task[]>();
const seriesByOwner = new Map<string, RecurringTaskSeries[]>();
let activeOwnerId = "guest";

const REPEAT_ID_PREFIX = "repeat:";

function readBucket(ownerId = activeOwnerId): Task[] {
  return tasksByOwner.get(ownerId) ?? [];
}

function writeBucket(next: Task[], ownerId = activeOwnerId): void {
  tasksByOwner.set(ownerId, next);
}

function readSeriesBucket(ownerId = activeOwnerId): RecurringTaskSeries[] {
  return seriesByOwner.get(ownerId) ?? [];
}

function writeSeriesBucket(next: RecurringTaskSeries[], ownerId = activeOwnerId): void {
  seriesByOwner.set(ownerId, next);
}

function makeOccurrenceId(seriesId: string, date: string): string {
  return `${REPEAT_ID_PREFIX}${seriesId}:${date}`;
}

function parseSeriesIdFromOccurrence(id: string): string | null {
  if (!id.startsWith(REPEAT_ID_PREFIX)) return null;
  const remainder = id.slice(REPEAT_ID_PREFIX.length);
  const lastColon = remainder.lastIndexOf(":");
  if (lastColon <= 0) return null;
  return remainder.slice(0, lastColon);
}

function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function normalizeRepeatRule(rule: TaskRepeatRule | null | undefined): TaskRepeatRule | null {
  if (!rule || rule.frequency === "none") return null;
  if (rule.endDate < rule.startDate) {
    throw new Error("End date cannot be earlier than start date.");
  }
  if (rule.frequency === "custom") {
    const uniqueDays = [...new Set(rule.weekdays.filter((day) => day >= 0 && day <= 6))].sort(
      (a, b) => a - b,
    );
    if (uniqueDays.length === 0) {
      throw new Error("Select at least one weekday.");
    }
    return {
      frequency: "custom",
      startDate: rule.startDate,
      endDate: rule.endDate,
      weekdays: uniqueDays,
    };
  }
  return {
    frequency: "daily",
    startDate: rule.startDate,
    endDate: rule.endDate,
    weekdays: [],
  };
}

function matchesSeriesDate(series: RecurringTaskSeries, dateKey: string): boolean {
  const { repeatRule } = series;
  if (dateKey < repeatRule.startDate || dateKey > repeatRule.endDate) return false;
  if (repeatRule.frequency === "daily") return true;
  if (repeatRule.frequency === "custom") {
    const parsed = parseLocalDateKey(dateKey);
    if (!parsed) return false;
    return repeatRule.weekdays.includes(parsed.getDay());
  }
  return false;
}

function materializeOccurrence(series: RecurringTaskSeries, dateKey: string): Task {
  const completion = series.completionsByDate[dateKey];
  return {
    id: makeOccurrenceId(series.id, dateKey),
    date: dateKey,
    title: series.title,
    completed: Boolean(completion),
    completedAt: completion?.completedAt ?? null,
    position: series.positionByDate[dateKey] ?? series.position,
    createdAt: series.createdAt,
    updatedAt: series.updatedAt,
    repeatSeriesId: series.id,
    repeatRule: {
      ...series.repeatRule,
      weekdays: [...series.repeatRule.weekdays],
    },
  };
}

export function setDailyTasksOwner(ownerId: string): void {
  activeOwnerId = ownerId || "guest";
}

export function getDailyTasksCompletedCount(ownerId = activeOwnerId): number {
  const oneTimeCount = readBucket(ownerId).filter((task) => task.completed).length;
  const repeatCount = readSeriesBucket(ownerId).reduce(
    (sum, series) => sum + Object.keys(series.completionsByDate).length,
    0,
  );
  return oneTimeCount + repeatCount;
}

export function getDailyTasksActivitySummary(ownerId = activeOwnerId) {
  const oneTime = readBucket(ownerId);
  const series = readSeriesBucket(ownerId);
  const completedOneTime = oneTime.filter((t) => t.completed);
  const pendingOneTime = oneTime.filter((t) => !t.completed);
  const repeatCompletions = series.reduce(
    (sum, s) => sum + Object.keys(s.completionsByDate).length,
    0,
  );
  const recent = oneTime
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      title: t.title,
      meta: `${t.completed ? "Completed" : "Pending"} · ${t.date}`,
    }));
  return {
    completed: completedOneTime.length + repeatCompletions,
    pending: pendingOneTime.length,
    recurringSeries: series.length,
    total: oneTime.length + repeatCompletions,
    recent,
  };
}

export interface DailyRangePoint {
  label: string;
  completed: number;
  pending: number;
}

export interface MonthWeekDetail {
  label: string;
  dateRange: string;
  days: DailyRangePoint[];
}

export interface DailyRangeStats {
  completed: number;
  pending: number;
  total: number;
  rate: number;
  points: DailyRangePoint[];
  monthWeeks?: MonthWeekDetail[];
  recent: { id: string; title: string; meta: string }[];
}

export function getDailyTasksRangeStats(
  startDate: string,
  endDate: string,
  mode: "day" | "week" | "month" | "year" | "custom",
  ownerId = activeOwnerId,
): DailyRangeStats {
  const start = parseLocalDateKey(startDate);
  const end = parseLocalDateKey(endDate);
  if (!start || !end || endDate < startDate) {
    return { completed: 0, pending: 0, total: 0, rate: 0, points: [], recent: [] };
  }

  const oneTime = readBucket(ownerId);
  const allSeries = readSeriesBucket(ownerId);

  const dayStats = new Map<string, { completed: number; pending: number }>();
  const recent: { id: string; title: string; meta: string; sortKey: string }[] = [];

  // Aggregate one-time tasks in range
  for (const task of oneTime) {
    if (task.date < startDate || task.date > endDate) continue;
    const entry = dayStats.get(task.date) ?? { completed: 0, pending: 0 };
    if (task.completed) entry.completed += 1;
    else entry.pending += 1;
    dayStats.set(task.date, entry);
    recent.push({
      id: task.id,
      title: task.title,
      meta: `${task.completed ? "Completed" : "Pending"} · ${task.date}`,
      sortKey: task.updatedAt,
    });
  }

  // Aggregate recurring occurrences in range
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (cursor <= end) {
    const key = formatLocalDateKey(cursor);
    for (const series of allSeries) {
      if (!matchesSeriesDate(series, key)) continue;
      const done = Boolean(series.completionsByDate[key]);
      const entry = dayStats.get(key) ?? { completed: 0, pending: 0 };
      if (done) entry.completed += 1;
      else entry.pending += 1;
      dayStats.set(key, entry);
      if (recent.length < 25) {
        recent.push({
          id: makeOccurrenceId(series.id, key),
          title: series.title,
          meta: `${done ? "Completed" : "Pending"} · ${key}`,
          sortKey: series.completionsByDate[key]?.completedAt ?? series.updatedAt,
        });
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  let completed = 0;
  let pending = 0;
  for (const val of dayStats.values()) {
    completed += val.completed;
    pending += val.pending;
  }
  const total = completed + pending;
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const points: DailyRangePoint[] = [];
  let monthWeeks: MonthWeekDetail[] | undefined;

  if (mode === "day") {
    points.push({ label: "Done", completed, pending: 0 });
    points.push({ label: "Pending", completed: pending, pending: 0 });
  } else if (mode === "week") {
    const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const c = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (c <= end) {
      const k = formatLocalDateKey(c);
      const st = dayStats.get(k) ?? { completed: 0, pending: 0 };
      points.push({ label: dayLabels[c.getDay()], completed: st.completed, pending: st.pending });
      c.setDate(c.getDate() + 1);
    }
  } else if (mode === "month") {
    const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const buckets: DailyRangePoint[] = [
      { label: "W1", completed: 0, pending: 0 },
      { label: "W2", completed: 0, pending: 0 },
      { label: "W3", completed: 0, pending: 0 },
      { label: "W4", completed: 0, pending: 0 },
      { label: "W5", completed: 0, pending: 0 },
    ];
    const weekDays: { label: string; days: DailyRangePoint[]; firstDay: number; lastDay: number }[] = [
      { label: "W1", days: [], firstDay: 0, lastDay: 0 },
      { label: "W2", days: [], firstDay: 0, lastDay: 0 },
      { label: "W3", days: [], firstDay: 0, lastDay: 0 },
      { label: "W4", days: [], firstDay: 0, lastDay: 0 },
      { label: "W5", days: [], firstDay: 0, lastDay: 0 },
    ];
    const c = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (c <= end) {
      const k = formatLocalDateKey(c);
      const dayNum = c.getDate();
      const idx = Math.min(4, Math.floor((dayNum - 1) / 7));
      const st = dayStats.get(k) ?? { completed: 0, pending: 0 };
      buckets[idx].completed += st.completed;
      buckets[idx].pending += st.pending;
      if (weekDays[idx].firstDay === 0) weekDays[idx].firstDay = dayNum;
      weekDays[idx].lastDay = dayNum;
      weekDays[idx].days.push({
        label: `${dayLabels[c.getDay()].slice(0, 2)} ${dayNum}`,
        completed: st.completed,
        pending: st.pending,
      });
      c.setDate(c.getDate() + 1);
    }
    points.push(...buckets);
    monthWeeks = weekDays
      .filter((w) => w.days.length > 0)
      .map((w) => ({
        label: w.label,
        dateRange: `${w.firstDay}–${w.lastDay}`,
        days: w.days,
      }));
  } else if (mode === "year") {
    const mLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const buckets: DailyRangePoint[] = mLabels.map((label) => ({
      label,
      completed: 0,
      pending: 0,
    }));
    for (const [key, st] of dayStats.entries()) {
      const mIdx = Math.max(0, Math.min(11, Number(key.slice(5, 7)) - 1));
      buckets[mIdx].completed += st.completed;
      buckets[mIdx].pending += st.pending;
    }
    points.push(...buckets);
  } else {
    // Custom: split range into up to 7 even buckets
    const allDates: string[] = [];
    const c = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (c <= end) {
      allDates.push(formatLocalDateKey(c));
      c.setDate(c.getDate() + 1);
    }
    const bucketCount = Math.min(7, Math.max(1, allDates.length));
    const bucketSize = Math.ceil(allDates.length / bucketCount);
    for (let i = 0; i < bucketCount; i += 1) {
      const slice = allDates.slice(i * bucketSize, (i + 1) * bucketSize);
      if (slice.length === 0) continue;
      let bComp = 0;
      let bPend = 0;
      for (const k of slice) {
        const st = dayStats.get(k);
        if (st) {
          bComp += st.completed;
          bPend += st.pending;
        }
      }
      const label = slice[0].slice(5); // MM-DD
      points.push({ label, completed: bComp, pending: bPend });
    }
  }

  return {
    completed,
    pending,
    total,
    rate,
    points,
    monthWeeks,
    recent: recent
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .slice(0, 8)
      .map(({ id, title, meta }) => ({ id, title, meta })),
  };
}

export function hasGuestDailyTasks(): boolean {
  return readBucket("guest").length > 0 || readSeriesBucket("guest").length > 0;
}

export function migrateGuestDailyTasksToOwner(targetOwnerId: string): number {
  if (!targetOwnerId || targetOwnerId === "guest") return 0;
  let count = 0;

  const guestItems = readBucket("guest");
  if (guestItems.length > 0) {
    const existing = readBucket(targetOwnerId);
    const existingIds = new Set(existing.map((item) => item.id));
    const copied = guestItems
      .filter((item) => !existingIds.has(item.id))
      .map((item) => ({ ...item, id: `migrated-${item.id}` }));
    if (copied.length > 0) {
      writeBucket([...existing, ...copied], targetOwnerId);
      count += copied.length;
    }
  }

  const guestSeries = readSeriesBucket("guest");
  if (guestSeries.length > 0) {
    const existingSeries = readSeriesBucket(targetOwnerId);
    const existingIds = new Set(existingSeries.map((item) => item.id));
    const copiedSeries = guestSeries
      .filter((item) => !existingIds.has(`migrated-${item.id}`))
      .map((item) => ({
        ...item,
        id: `migrated-${item.id}`,
        repeatRule: { ...item.repeatRule, weekdays: [...item.repeatRule.weekdays] },
        completionsByDate: { ...item.completionsByDate },
        positionByDate: { ...item.positionByDate },
      }));
    if (copiedSeries.length > 0) {
      writeSeriesBucket([...existingSeries, ...copiedSeries], targetOwnerId);
      count += copiedSeries.length;
    }
  }

  return count;
}

export function listDailyTasksSync(date: string): Task[] {
  const oneTime = readBucket()
    .filter((task) => task.date === date)
    .map((task) => ({ ...task }));

  const seenSeriesIds = new Set<string>();
  const recurring: Task[] = [];
  for (const series of readSeriesBucket()) {
    if (seenSeriesIds.has(series.id)) continue;
    if (matchesSeriesDate(series, date)) {
      seenSeriesIds.add(series.id);
      recurring.push(materializeOccurrence(series, date));
    }
  }

  return [...oneTime, ...recurring].sort((a, b) => a.position - b.position);
}

export async function listDailyTasks(date: string): Promise<Task[]> {
  return listDailyTasksSync(date);
}

export async function listTaskDates(startDate: string, endDate: string): Promise<string[]> {
  const dates = new Set<string>();

  for (const task of readBucket()) {
    if (task.date >= startDate && task.date < endDate) {
      dates.add(task.date);
    }
  }

  const start = parseLocalDateKey(startDate);
  const end = parseLocalDateKey(endDate);
  const allSeries = readSeriesBucket();
  if (start && end && allSeries.length > 0) {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (cursor < end) {
      const key = formatLocalDateKey(cursor);
      for (const series of allSeries) {
        if (matchesSeriesDate(series, key)) {
          dates.add(key);
          break;
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return [...dates].sort();
}

export async function createDailyTask(
  date: string,
  title: string,
  repeatRule?: TaskRepeatRule | null,
): Promise<Task | null> {
  const now = new Date().toISOString();
  const normalizedRule = normalizeRepeatRule(repeatRule);
  const existingOnDate = listDailyTasksSync(date);
  const position = existingOnDate.reduce((max, task) => Math.max(max, task.position), -1) + 1;

  if (normalizedRule) {
    const series: RecurringTaskSeries = {
      id: `ser_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      title,
      position,
      repeatRule: normalizedRule,
      completionsByDate: {},
      positionByDate: { [date]: position },
      createdAt: now,
      updatedAt: now,
    };
    writeSeriesBucket([...readSeriesBucket(), series]);
    return matchesSeriesDate(series, date) ? materializeOccurrence(series, date) : null;
  }

  const task: Task = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    date,
    title,
    completed: false,
    completedAt: null,
    position,
    createdAt: now,
    updatedAt: now,
    repeatSeriesId: null,
    repeatRule: null,
  };
  writeBucket([...readBucket(), task]);
  return { ...task };
}

export async function updateDailyTask(
  id: string,
  date: string,
  title: string,
  repeatRule?: TaskRepeatRule | null,
): Promise<Task | null> {
  const now = new Date().toISOString();
  const normalizedRule = repeatRule === undefined ? undefined : normalizeRepeatRule(repeatRule);
  const seriesId = parseSeriesIdFromOccurrence(id);

  if (seriesId) {
    const allSeries = readSeriesBucket();
    const target = allSeries.find((series) => series.id === seriesId);
    if (!target) return null;

    // Downgrade recurring series to a single one-time task on the current date.
    if (normalizedRule === null) {
      const completion = target.completionsByDate[date];
      const oneTime: Task = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        date,
        title,
        completed: Boolean(completion),
        completedAt: completion?.completedAt ?? null,
        position: target.positionByDate[date] ?? target.position,
        createdAt: target.createdAt,
        updatedAt: now,
        repeatSeriesId: null,
        repeatRule: null,
      };
      writeSeriesBucket(allSeries.filter((series) => series.id !== seriesId));
      writeBucket([...readBucket(), oneTime]);
      return { ...oneTime };
    }

    const updatedSeries: RecurringTaskSeries = {
      ...target,
      title,
      repeatRule: normalizedRule ?? target.repeatRule,
      updatedAt: now,
    };
    writeSeriesBucket(allSeries.map((series) => (series.id === seriesId ? updatedSeries : series)));
    return matchesSeriesDate(updatedSeries, date)
      ? materializeOccurrence(updatedSeries, date)
      : null;
  }

  const tasks = readBucket();
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;

  // Upgrade one-time task to a recurring series.
  if (normalizedRule) {
    const completionsByDate =
      previous.completed && previous.completedAt
        ? { [date]: { completedAt: previous.completedAt } }
        : {};
    const series: RecurringTaskSeries = {
      id: `ser_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      title,
      position: previous.position,
      repeatRule: normalizedRule,
      completionsByDate,
      positionByDate: { [date]: previous.position },
      createdAt: previous.createdAt,
      updatedAt: now,
    };
    writeBucket(tasks.filter((task) => task.id !== id));
    writeSeriesBucket([...readSeriesBucket(), series]);
    return matchesSeriesDate(series, date) ? materializeOccurrence(series, date) : null;
  }

  const updated = { ...previous, title, updatedAt: now };
  writeBucket(tasks.map((task) => (task.id === id ? updated : task)));
  return { ...updated };
}

export async function toggleDailyTask(id: string, date: string): Promise<Task | null> {
  const now = new Date().toISOString();
  const seriesId = parseSeriesIdFromOccurrence(id);

  if (seriesId) {
    const allSeries = readSeriesBucket();
    const target = allSeries.find((series) => series.id === seriesId);
    if (!target || !matchesSeriesDate(target, date)) return null;

    const nextCompletions = { ...target.completionsByDate };
    if (nextCompletions[date]) {
      delete nextCompletions[date];
    } else {
      nextCompletions[date] = { completedAt: now };
    }

    const updatedSeries: RecurringTaskSeries = {
      ...target,
      completionsByDate: nextCompletions,
      updatedAt: now,
    };
    writeSeriesBucket(allSeries.map((series) => (series.id === seriesId ? updatedSeries : series)));
    return materializeOccurrence(updatedSeries, date);
  }

  const tasks = readBucket();
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;
  const updated = {
    ...previous,
    completed: !previous.completed,
    completedAt: previous.completed ? null : now,
    updatedAt: now,
  };
  writeBucket(tasks.map((task) => (task.id === id ? updated : task)));
  return { ...updated };
}

export async function deleteDailyTask(id: string, date: string): Promise<DeletedTaskSnapshot | null> {
  const seriesId = parseSeriesIdFromOccurrence(id);
  if (seriesId) {
    const allSeries = readSeriesBucket();
    const deletedSeries = allSeries.find((series) => series.id === seriesId);
    if (!deletedSeries) return null;
    writeSeriesBucket(allSeries.filter((series) => series.id !== seriesId));
    return {
      task: materializeOccurrence(deletedSeries, date),
      series: {
        ...deletedSeries,
        repeatRule: { ...deletedSeries.repeatRule, weekdays: [...deletedSeries.repeatRule.weekdays] },
        completionsByDate: { ...deletedSeries.completionsByDate },
        positionByDate: { ...deletedSeries.positionByDate },
      },
    };
  }

  const tasks = readBucket();
  const deleted = tasks.find((task) => task.id === id && task.date === date);
  if (!deleted) return null;
  writeBucket(tasks.filter((task) => task.id !== id));
  return { task: { ...deleted } };
}

export async function restoreDailyTask(snapshot: DeletedTaskSnapshot | Task): Promise<void> {
  if ("task" in snapshot && snapshot.series) {
    const existingSeries = readSeriesBucket();
    if (!existingSeries.some((item) => item.id === snapshot.series!.id)) {
      writeSeriesBucket([...existingSeries, snapshot.series]);
    }
    return;
  }

  const task = "task" in snapshot ? snapshot.task : snapshot;
  const tasks = readBucket();
  if (!tasks.some((current) => current.id === task.id)) {
    writeBucket([...tasks, { ...task }]);
  }
}

export async function reorderDailyTasks(date: string, orderedTasks: Task[]): Promise<void> {
  const oneTimePositions = new Map<string, number>();
  const seriesPositions = new Map<string, number>();

  orderedTasks.forEach((task, index) => {
    const seriesId = parseSeriesIdFromOccurrence(task.id);
    if (seriesId) {
      seriesPositions.set(seriesId, index);
    } else {
      oneTimePositions.set(task.id, index);
    }
  });

  if (oneTimePositions.size > 0) {
    const now = new Date().toISOString();
    writeBucket(
      readBucket().map((task) => {
        if (task.date !== date) return task;
        const position = oneTimePositions.get(task.id);
        return position === undefined ? task : { ...task, position, updatedAt: now };
      }),
    );
  }

  if (seriesPositions.size > 0) {
    const now = new Date().toISOString();
    writeSeriesBucket(
      readSeriesBucket().map((series) => {
        const position = seriesPositions.get(series.id);
        if (position === undefined) return series;
        return {
          ...series,
          positionByDate: { ...series.positionByDate, [date]: position },
          updatedAt: now,
        };
      }),
    );
  }
}
