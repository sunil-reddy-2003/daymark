import { Task } from "../types/task";

// Temporary in-memory store. All daily tasks are discarded when the app process ends.
let tasks: Task[] = [];

export async function listDailyTasks(date: string): Promise<Task[]> {
  return tasks.filter((task) => task.date === date).sort((a, b) => a.position - b.position).map((task) => ({ ...task }));
}

export async function listTaskDates(startDate: string, endDate: string): Promise<string[]> {
  return [...new Set(tasks.filter((task) => task.date >= startDate && task.date < endDate).map((task) => task.date))].sort();
}

export async function createDailyTask(date: string, title: string): Promise<Task> {
  const now = new Date().toISOString();
  const position = tasks.filter((task) => task.date === date).reduce((max, task) => Math.max(max, task.position), -1) + 1;
  const task: Task = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, date, title, completed: false, completedAt: null, position, createdAt: now, updatedAt: now };
  tasks = [...tasks, task];
  return { ...task };
}

export async function updateDailyTask(id: string, date: string, title: string): Promise<Task | null> {
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;
  const updated = { ...previous, title, updatedAt: new Date().toISOString() };
  tasks = tasks.map((task) => task.id === id ? updated : task);
  return { ...updated };
}

export async function toggleDailyTask(id: string, date: string): Promise<Task | null> {
  const previous = tasks.find((task) => task.id === id && task.date === date);
  if (!previous) return null;
  const now = new Date().toISOString();
  const updated = { ...previous, completed: !previous.completed, completedAt: previous.completed ? null : now, updatedAt: now };
  tasks = tasks.map((task) => task.id === id ? updated : task);
  return { ...updated };
}

export async function deleteDailyTask(id: string, date: string): Promise<Task | null> {
  const deleted = tasks.find((task) => task.id === id && task.date === date);
  if (!deleted) return null;
  tasks = tasks.filter((task) => task.id !== id);
  return { ...deleted };
}

export async function restoreDailyTask(task: Task): Promise<void> {
  if (!tasks.some((current) => current.id === task.id)) tasks = [...tasks, { ...task }];
}

export async function reorderDailyTasks(date: string, orderedTasks: Task[]): Promise<void> {
  const positions = new Map(orderedTasks.map((task, index) => [task.id, index]));
  tasks = tasks.map((task) => {
    if (task.date !== date) return task;
    const position = positions.get(task.id);
    return position === undefined ? task : { ...task, position, updatedAt: new Date().toISOString() };
  });
}
