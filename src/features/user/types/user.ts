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
  email: string;
  avatarPreset: AvatarPresetId;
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
  goalPauseReminders: boolean;
  streakReminders: boolean;
  dailySummaryReminders: boolean;
  compactCards: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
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

export type UserRoute =
  | "main"
  | "sign_in"
  | "sign_up"
  | "edit_profile"
  | "personal_info"
  | "notifications"
  | "appearance"
  | "privacy"
  | "help"
  | "about";
