import { Task } from "../types/task";

// Temporary in-memory store partitioned by ownerId. All daily tasks are discarded when the app process ends.
const tasksByOwner = new Map<string, Task[]>();
let activeOwnerId = "guest";

function readBucket(ownerId = activeOwnerId): Task[] {
  return tasksByOwner.get(ownerId) ?? [];
}

function writeBucket(next: Task[], ownerId = activeOwnerId): void {
  tasksByOwner.set(ownerId, next);
}

export function setDailyTasksOwner(ownerId: string): void {
  activeOwnerId = ownerId || "guest";
}

export function getDailyTasksCompletedCount(ownerId = activeOwnerId): number {
  return readBucket(ownerId).filter((task) => task.completed).length;
}

export function hasGuestDailyTasks(): boolean {
  return readBucket("guest").length > 0;
}

export function migrateGuestDailyTasksToOwner(targetOwnerId: string): number {
  if (!targetOwnerId || targetOwnerId === "guest") return 0;
  const guestItems = readBucket("guest");
  if (guestItems.length === 0) return 0;
  const existing = readBucket(targetOwnerId);
  const existingIds = new Set(existing.map((item) => item.id));
  const copied = guestItems
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({ ...item, id: `migrated-${item.id}` }));
  if (copied.length > 0) {
    writeBucket([...existing, ...copied], targetOwnerId);
  }
  return copied.length;
}

export function listDailyTasksSync(date: string): Task[] {
  return readBucket()
    .filter((task) => task.date === date)
    .sort((a, b) => a.position - b.position)
    .map((task) => ({ ...task }));
}

export async function listDailyTasks(date: string): Promise<Task[]> {
  return listDailyTasksSync(date);
}

export async function listTaskDates(startDate: string, endDate: string): Promise<string[]> {
  return [...new Set(readBucket().filter((task) => task.date >= startDate && task.date < endDate).map((task) => task.date))].sort();
}

export async function createDailyTask(date: string, title: string): Promise<Task> {
  const now = new Date().toISOString();
  const tasks = readBucket();
  const position = tasks.filter((task) => task.date === date).reduce((max, task) => Math.max(max, task.position), -1) + 1;
  const task: Task = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, date, title, completed: false, completedAt: null, position, createdAt: now, updatedAt: now };
  writeBucket([...tasks, task]);
  return { ...task };
}

export async function updateDailyTask(id: string, date: string, title: string): Promise<Task | null> {
  const tasks = readBucket();
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;
  const updated = { ...previous, title, updatedAt: new Date().toISOString() };
  writeBucket(tasks.map((task) => task.id === id ? updated : task));
  return { ...updated };
}

export async function toggleDailyTask(id: string, date: string): Promise<Task | null> {
  const tasks = readBucket();
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;
  const now = new Date().toISOString();
  const updated = { ...previous, completed: !previous.completed, completedAt: previous.completed ? null : now, updatedAt: now };
  writeBucket(tasks.map((task) => task.id === id ? updated : task));
  return { ...updated };
}

export async function deleteDailyTask(id: string, date: string): Promise<Task | null> {
  const tasks = readBucket();
  const deleted = tasks.find((task) => task.id === id && task.date === date);
  if (!deleted) return null;
  writeBucket(tasks.filter((task) => task.id !== id));
  return { ...deleted };
}

export async function restoreDailyTask(task: Task): Promise<void> {
  const tasks = readBucket();
  if (!tasks.some((current) => current.id === task.id)) writeBucket([...tasks, { ...task }]);
}

export async function reorderDailyTasks(date: string, orderedTasks: Task[]): Promise<void> {
  const positions = new Map(orderedTasks.map((task, index) => [task.id, index]));
  writeBucket(
    readBucket().map((task) => {
      if (task.date !== date) return task;
      const position = positions.get(task.id);
      return position === undefined ? task : { ...task, position, updatedAt: new Date().toISOString() };
    }),
  );
}
