export interface CommonTask {
  id: string;
  title: string;
  completed: boolean;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}
