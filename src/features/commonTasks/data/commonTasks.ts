import { CommonTask } from "../types/commonTask";

// Temporary in-memory store. Notes are discarded when the app process ends.
let tasks: CommonTask[] = [];

export async function listCommonTasks(): Promise<CommonTask[]> {
  return tasks.slice().sort((a, b) => Number(a.completed) - Number(b.completed) || a.position - b.position).map((task) => ({ ...task }));
}

export async function createCommonTask(title: string): Promise<void> {
  const now = new Date().toISOString();
  const position = tasks.reduce((max, task) => Math.max(max, task.position), -1) + 1;
  tasks = [...tasks, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, title, completed: false, completedAt: null, position, createdAt: now, updatedAt: now }];
}

export async function updateCommonTask(id: string, title: string): Promise<void> {
  const now = new Date().toISOString();
  tasks = tasks.map((task) => task.id === id ? { ...task, title, updatedAt: now } : task);
}

export async function toggleCommonTask(id: string): Promise<void> {
  const now = new Date().toISOString();
  tasks = tasks.map((task) => task.id === id ? { ...task, completed: !task.completed, completedAt: !task.completed ? now : null, updatedAt: now } : task);
}

export async function deleteCommonTask(id: string): Promise<void> {
  tasks = tasks.filter((task) => task.id !== id);
}

export async function reorderCommonTasks(ordered: CommonTask[]): Promise<void> {
  const positions = new Map(ordered.map((task, index) => [task.id, index]));
  tasks = tasks.map((task) => {
    const position = positions.get(task.id);
    return position === undefined ? task : { ...task, position };
  });
}
