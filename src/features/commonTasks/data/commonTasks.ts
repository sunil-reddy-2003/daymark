import { CommonTask } from "../types/commonTask";

// Temporary in-memory store partitioned by ownerId. Notes are discarded when the app process ends.
const tasksByOwner = new Map<string, CommonTask[]>();
let activeOwnerId = "guest";

function readBucket(ownerId = activeOwnerId): CommonTask[] {
  return tasksByOwner.get(ownerId) ?? [];
}

function writeBucket(next: CommonTask[], ownerId = activeOwnerId): void {
  tasksByOwner.set(ownerId, next);
}

export function setCommonTasksOwner(ownerId: string): void {
  activeOwnerId = ownerId || "guest";
}

export function getCommonTasksCompletedCount(ownerId = activeOwnerId): number {
  return readBucket(ownerId).filter((task) => task.completed).length;
}

export function getCommonTasksActivitySummary(ownerId = activeOwnerId) {
  const items = readBucket(ownerId);
  const completed = items.filter((t) => t.completed).length;
  const pending = items.length - completed;
  const recent = items
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      title: t.title,
      meta: t.completed ? "Completed" : "Pending",
    }));
  return { completed, pending, total: items.length, recent };
}

export function hasGuestCommonTasks(): boolean {
  return readBucket("guest").length > 0;
}

export function migrateGuestCommonTasksToOwner(targetOwnerId: string): number {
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

export async function listCommonTasks(): Promise<CommonTask[]> {
  return readBucket()
    .slice()
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.position - b.position)
    .map((task) => ({ ...task }));
}

export async function createCommonTask(title: string): Promise<CommonTask> {
  const now = new Date().toISOString();
  const tasks = readBucket();
  const position = tasks.reduce((max, task) => Math.max(max, task.position), -1) + 1;
  const created: CommonTask = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, title, completed: false, completedAt: null, position, createdAt: now, updatedAt: now };
  writeBucket([...tasks, created]);
  return { ...created };
}

export async function updateCommonTask(id: string, title: string): Promise<void> {
  const now = new Date().toISOString();
  writeBucket(readBucket().map((task) => task.id === id ? { ...task, title, updatedAt: now } : task));
}

export async function toggleCommonTask(id: string): Promise<void> {
  const now = new Date().toISOString();
  writeBucket(readBucket().map((task) => task.id === id ? { ...task, completed: !task.completed, completedAt: !task.completed ? now : null, updatedAt: now } : task));
}

export async function deleteCommonTask(id: string): Promise<void> {
  writeBucket(readBucket().filter((task) => task.id !== id));
}

export async function reorderCommonTasks(ordered: CommonTask[]): Promise<void> {
  const positions = new Map(ordered.map((task, index) => [task.id, index]));
  writeBucket(
    readBucket().map((task) => {
      const position = positions.get(task.id);
      return position === undefined ? task : { ...task, position };
    }),
  );
}
