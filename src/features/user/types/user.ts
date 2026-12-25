import type { ThemeId } from "../../../theme/themes";

export type AuthStatus = "restoring" | "guest" | "authenticated" | "signing_out";

export type AvatarPresetId = "sage" | "moss" | "charcoal" | "mist" | "slate" | "obsidian";

export interface AvatarPreset {
  id: AvatarPresetId;
  label: string;
  backgroundColor: string;
  foregroundColor: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: "sage", label: "Sage", backgroundColor: "#b9cabe", foregroundColor: "#121212" },
  { id: "moss", label: "Moss", backgroundColor: "#50605a", foregroundColor: "#ebf1ed" },
  { id: "charcoal", label: "Charcoal", backgroundColor: "#2d2e2b", foregroundColor: "#ebf1ed" },
  { id: "mist", label: "Mist", backgroundColor: "#ebf1ed", foregroundColor: "#121212" },
  { id: "slate", label: "Slate", backgroundColor: "#81938a", foregroundColor: "#121212" },
  { id: "obsidian", label: "Obsidian", backgroundColor: "#121212", foregroundColor: "#ebf1ed" },
];

export interface UserProfile {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  dateOfBirth?: string | null;
  phoneCountryCode?: string | null;
  phoneNumber?: string | null;
  avatarPreset: AvatarPresetId;
  avatarUri?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string;
  user: UserProfile;
}

export interface UserPreferences {
  themeId: ThemeId;
  goalPauseReminders: boolean;
  streakReminders: boolean;
  dailySummaryReminders: boolean;
  compactCards: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  themeId: "sage",
  goalPauseReminders: true,
  streakReminders: true,
  dailySummaryReminders: false,
  compactCards: false,
  reduceMotion: false,
};

export interface ActivityStats {
  totalTasksCompleted: number;
  currentStreak: number;
  goalsAchieved: number;
  totalDiaryEntries: number;
}

export interface AuthResult<T = AuthSession> {
  ok: boolean;
  data?: T;
  error?: string;
}

export type ActivityCategory =
  | "daily_tasks"
  | "common_tasks"
  | "goals"
  | "streaks"
  | "diary";

export interface ActivityRecentItem {
  id: string;
  title: string;
  meta: string;
}

export interface DetailedActivityStats {
  dailyTasks: {
    completed: number;
    pending: number;
    recurringSeries: number;
    total: number;
    recent: ActivityRecentItem[];
  };
  commonTasks: {
    completed: number;
    pending: number;
    total: number;
    recent: ActivityRecentItem[];
  };
  goals: {
    active: number;
    paused: number;
    completed: number;
    total: number;
    achievedGoals: { id: string; name: string; durationDays: number; completedDate: string }[];
    recent: ActivityRecentItem[];
  };
  streaks: {
    bestStreak: number;
    checkedInToday: number;
    remainingToday: number;
    total: number;
    plants: { id: string; name: string; streak: number; checkedInToday: boolean }[];
    recent: ActivityRecentItem[];
  };
  diary: {
    totalEntries: number;
    recent: ActivityRecentItem[];
  };
}

export type UserRoute =
  | "main"
  | "sign_in"
  | "sign_up"
  | "edit_profile"
  | "settings"
  | "change_password"
  | "activity_detail";
