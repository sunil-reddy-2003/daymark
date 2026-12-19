export interface Task {
  id: string;
  date: string;
  title: string;
  completed: boolean;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskDTO {
  date: string;
  title: string;
}

export interface UpdateTaskDTO {
  id: string;
  title: string;
}
