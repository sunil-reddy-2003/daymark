import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  hasGuestCommonTasks,
  migrateGuestCommonTasksToOwner,
  setCommonTasksOwner,
} from "../../commonTasks/data/commonTasks";
import {
  hasGuestDailyTasks,
  migrateGuestDailyTasksToOwner,
  setDailyTasksOwner,
} from "../../dailyTasks/data/dailyTasks";
import {
  hasGuestGoals,
  migrateGuestGoalsToOwner,
  setGoalsOwner,
} from "../../countdownGoals/data/goals";
import {
  hasGuestStreaks,
  migrateGuestStreaksToOwner,
  setStreaksOwner,
} from "../../countdownGoals/data/streaks";
import {
  changeAccountPassword,
  isRemoteAuthConfigured,
  loadPreferencesForOwner,
  registerAccount,
  requestPasswordReset as requestPasswordResetService,
  restoreStoredSession,
  savePreferencesForOwner,
  signInAccount,
  signOutAccount,
  updateAccountProfile,
} from "../services/authService";
import {
  AuthResult,
  AuthSession,
  AuthStatus,
  AvatarPresetId,
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
  UserProfile,
} from "../types/user";

interface AuthContextValue {
  status: AuthStatus;
  user: UserProfile | null;
  preferences: UserPreferences;
  ownerId: string;
  accountVersion: number;
  isRemoteAuth: boolean;
  guestDataAvailable: boolean;
  guestMigrationDismissed: boolean;
  signUp: (
    firstName: string,
    lastName: string,
    email: string,
    password: string,
  ) => Promise<AuthResult<AuthSession>>;
  signIn: (email: string, password: string) => Promise<AuthResult<AuthSession>>;
  signOut: () => Promise<void>;
  updateProfile: (patch: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    dateOfBirth?: string | null;
    phoneCountryCode?: string | null;
    phoneNumber?: string | null;
    avatarPreset?: AvatarPresetId;
    avatarUri?: string | null;
  }) => Promise<AuthResult<AuthSession>>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult<string>>;
  requestPasswordReset: (email: string) => Promise<AuthResult<string>>;
  migrateGuestData: () => number;
  dismissGuestMigration: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyDataOwner(nextOwnerId: string): void {
  const safeId = nextOwnerId || "guest";
  setDailyTasksOwner(safeId);
  setCommonTasksOwner(safeId);
  setGoalsOwner(safeId);
  setStreaksOwner(safeId);
}

function checkHasGuestData(): boolean {
  return (
    hasGuestDailyTasks() ||
    hasGuestCommonTasks() ||
    hasGuestGoals() ||
    hasGuestStreaks()
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("restoring");
  const [session, setSession] = useState<AuthSession | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>({
    ...DEFAULT_USER_PREFERENCES,
  });
  const [accountVersion, setAccountVersion] = useState(0);
  const [guestMigrationDismissed, setGuestMigrationDismissed] = useState(false);
  const inFlightRef = useRef(false);

  const ownerId = session?.user.id ?? "guest";

  useEffect(() => {
    let active = true;
    void (async () => {
      const restored = await restoreStoredSession();
      if (!active) return;
      if (restored) {
        applyDataOwner(restored.user.id);
        const prefs = await loadPreferencesForOwner(restored.user.id);
        if (!active) return;
        setSession(restored);
        setPreferences(prefs);
        setStatus("authenticated");
      } else {
        applyDataOwner("guest");
        const prefs = await loadPreferencesForOwner("guest");
        if (!active) return;
        setSession(null);
        setPreferences(prefs);
        setStatus("guest");
      }
      setAccountVersion((v) => v + 1);
    })();
    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(
    async (
      firstName: string,
      lastName: string,
      email: string,
      password: string,
    ): Promise<AuthResult<AuthSession>> => {
      if (inFlightRef.current) {
        return { ok: false, error: "Please wait for the current request to finish." };
      }
      inFlightRef.current = true;
      try {
        const result = await registerAccount(firstName, lastName, email, password);
        if (result.ok && result.data) {
          applyDataOwner(result.data.user.id);
          const prefs = await loadPreferencesForOwner(result.data.user.id);
          setSession(result.data);
          setPreferences(prefs);
          setGuestMigrationDismissed(false);
          setStatus("authenticated");
          setAccountVersion((v) => v + 1);
        }
        return result;
      } finally {
        inFlightRef.current = false;
      }
    },
    [],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult<AuthSession>> => {
      if (inFlightRef.current) {
        return { ok: false, error: "Please wait for the current request to finish." };
      }
      inFlightRef.current = true;
      try {
        const result = await signInAccount(email, password);
        if (result.ok && result.data) {
          applyDataOwner(result.data.user.id);
          const prefs = await loadPreferencesForOwner(result.data.user.id);
          setSession(result.data);
          setPreferences(prefs);
          setGuestMigrationDismissed(false);
          setStatus("authenticated");
          setAccountVersion((v) => v + 1);
        }
        return result;
      } finally {
        inFlightRef.current = false;
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setStatus("signing_out");
    try {
      const current = session;
      await signOutAccount(current);
      applyDataOwner("guest");
      const guestPrefs = await loadPreferencesForOwner("guest");
      setSession(null);
      setPreferences(guestPrefs);
      setGuestMigrationDismissed(false);
      setStatus("guest");
      setAccountVersion((v) => v + 1);
    } finally {
      inFlightRef.current = false;
    }
  }, [session]);

  const updateProfile = useCallback(
    async (patch: {
      fullName?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      dateOfBirth?: string | null;
      phoneCountryCode?: string | null;
      phoneNumber?: string | null;
      avatarPreset?: AvatarPresetId;
      avatarUri?: string | null;
    }): Promise<AuthResult<AuthSession>> => {
      if (!session) {
        return { ok: false, error: "Sign in to update your profile." };
      }
      const result = await updateAccountProfile(session, patch);
      if (result.ok && result.data) {
        setSession(result.data);
      }
      return result;
    },
    [session],
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        void savePreferencesForOwner(ownerId, next);
        return next;
      });
    },
    [ownerId],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthResult<string>> => {
      if (!session) {
        return { ok: false, error: "Sign in to change your password." };
      }
      return changeAccountPassword(session, currentPassword, newPassword);
    },
    [session],
  );

  const requestPasswordReset = useCallback(
    async (email: string) => requestPasswordResetService(email),
    [],
  );

  const migrateGuestData = useCallback((): number => {
    if (!session) return 0;
    const count =
      migrateGuestDailyTasksToOwner(session.user.id) +
      migrateGuestCommonTasksToOwner(session.user.id) +
      migrateGuestGoalsToOwner(session.user.id) +
      migrateGuestStreaksToOwner(session.user.id);
    setGuestMigrationDismissed(true);
    setAccountVersion((v) => v + 1);
    return count;
  }, [session]);

  const dismissGuestMigration = useCallback(() => {
    setGuestMigrationDismissed(true);
  }, []);

  const guestDataAvailable = status === "authenticated" && checkHasGuestData();

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      preferences,
      ownerId,
      accountVersion,
      isRemoteAuth: isRemoteAuthConfigured,
      guestDataAvailable,
      guestMigrationDismissed,
      signUp,
      signIn,
      signOut,
      updateProfile,
      updatePreferences,
      changePassword,
      requestPasswordReset,
      migrateGuestData,
      dismissGuestMigration,
    }),
    [
      status,
      session,
      preferences,
      ownerId,
      accountVersion,
      guestDataAvailable,
      guestMigrationDismissed,
      signUp,
      signIn,
      signOut,
      updateProfile,
      updatePreferences,
      changePassword,
      requestPasswordReset,
      migrateGuestData,
      dismissGuestMigration,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
