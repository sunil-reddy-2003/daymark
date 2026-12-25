import {
  AuthResult,
  AuthSession,
  AvatarPresetId,
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
  UserProfile,
} from "../types/user";
import {
  deleteSecureItem,
  readSecureItem,
  storageKeys,
  writeSecureItem,
} from "./secureStorage";

/**
 * Backend API contract required for production remote authentication.
 * Set EXPO_PUBLIC_API_BASE_URL once the backend is deployed:
 *   POST   /v1/auth/register          { fullName, email, password } -> AuthSession
 *   POST   /v1/auth/login             { email, password }           -> AuthSession
 *   POST   /v1/auth/refresh           { refreshToken }              -> AuthSession
 *   POST   /v1/auth/logout            Bearer <accessToken>          -> 204
 *   POST   /v1/auth/forgot-password   { email }                     -> 200
 *   GET    /v1/users/me               Bearer <accessToken>          -> UserProfile
 *   PATCH  /v1/users/me               { fullName?, email?, avatarPreset? } -> UserProfile
 *
 * Current workspace status: NO backend server is connected yet.
 * When EXPO_PUBLIC_API_BASE_URL is unset, this service uses a local
 * in-memory account registry (process lifetime only; salted digest,
 * never stores plain-text passwords in AsyncStorage or SecureStore).
 */
const API_BASE_URL =
  typeof process !== "undefined" && process.env?.EXPO_PUBLIC_API_BASE_URL
    ? process.env.EXPO_PUBLIC_API_BASE_URL.replace(/\/+$/, "")
    : "";

export const isRemoteAuthConfigured = Boolean(API_BASE_URL);

export const PASSWORD_POLICY = {
  minLength: 8,
  requireUpper: true,
  requireLower: true,
  requireNumber: true,
  requireSymbol: true,
};

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function validateDateOfBirth(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return "Use YYYY-MM-DD format for date of birth.";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return "Enter a valid date of birth.";
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (parsed > today) return "Date of birth cannot be in the future.";
  if (year < 1900) return "Enter a valid year of birth.";
  return null;
}

export function validatePhoneNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return "Enter a valid mobile number (7–15 digits).";
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return "Email address is required.";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) return "Enter a valid email address.";
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return "Password is required.";
  if (password.length < PASSWORD_POLICY.minLength) {
    return `Password must be at least ${PASSWORD_POLICY.minLength} characters.`;
  }
  if (PASSWORD_POLICY.requireUpper && !/[A-Z]/.test(password)) {
    return "Include at least one uppercase letter.";
  }
  if (PASSWORD_POLICY.requireLower && !/[a-z]/.test(password)) {
    return "Include at least one lowercase letter.";
  }
  if (PASSWORD_POLICY.requireNumber && !/[0-9]/.test(password)) {
    return "Include at least one number.";
  }
  if (PASSWORD_POLICY.requireSymbol && !/[^A-Za-z0-9]/.test(password)) {
    return "Include at least one symbol.";
  }
  return null;
}

export function getPasswordChecks(password: string) {
  return [
    { label: "A minimum of 8 characters", passed: password.length >= PASSWORD_POLICY.minLength },
    { label: "Lower and uppercase letters", passed: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: "At least 1 number", passed: /[0-9]/.test(password) },
    { label: "At least 1 symbol", passed: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
  fraction: number;
} {
  const checks = getPasswordChecks(password);
  const score = checks.filter((c) => c.passed).length;
  if (score <= 1) return { score, label: "Weak", color: "#D94B43", fraction: password ? 0.25 : 0 };
  if (score === 2) return { score, label: "Fair", color: "#C4843E", fraction: 0.5 };
  if (score === 3) return { score, label: "Good", color: "#50605a", fraction: 0.75 };
  return { score, label: "Very Strong", color: "#2E9E5B", fraction: 1 };
}

// Temporary in-memory registry for local-only mode. Never persisted to disk.
interface LocalAccountRecord {
  user: UserProfile;
  salt: string;
  passwordDigest: string;
}

const localAccountsByEmail = new Map<string, LocalAccountRecord>();
const localSessionsByToken = new Map<string, { userId: string; expiresAt: string }>();

function makeRandomToken(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

// Lightweight non-reversible salted digest used solely for temporary in-memory mode.
function localDigest(password: string, salt: string): string {
  const input = `${salt}:${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

function isValidUserProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<UserProfile>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.fullName === "string" &&
    typeof candidate.email === "string" &&
    typeof candidate.avatarPreset === "string"
  );
}

function isValidSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AuthSession>;
  return (
    typeof candidate.accessToken === "string" &&
    typeof candidate.expiresAt === "string" &&
    isValidUserProfile(candidate.user)
  );
}

function isSessionExpired(session: AuthSession): boolean {
  const expiresMs = Date.parse(session.expiresAt);
  return Number.isNaN(expiresMs) || expiresMs <= Date.now();
}

async function safeFetchJson<T>(
  path: string,
  options: RequestInit,
): Promise<{ ok: boolean; status: number; data?: T; message?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
    const text = await response.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = undefined;
      }
    }
    if (!response.ok) {
      const serverMessage =
        parsed && typeof parsed === "object" && "message" in parsed && typeof (parsed as { message?: unknown }).message === "string"
          ? (parsed as { message: string }).message
          : `Request failed (${response.status}).`;
      return { ok: false, status: response.status, message: serverMessage };
    }
    return { ok: true, status: response.status, data: parsed as T };
  } catch {
    return { ok: false, status: 0, message: "Network error. Check your connection and try again." };
  }
}

export async function restoreStoredSession(): Promise<AuthSession | null> {
  const raw = await readSecureItem(storageKeys.session);
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await deleteSecureItem(storageKeys.session);
    return null;
  }

  if (!isValidSession(parsed)) {
    await deleteSecureItem(storageKeys.session);
    return null;
  }

  if (isSessionExpired(parsed)) {
    if (isRemoteAuthConfigured && parsed.refreshToken) {
      const refreshed = await refreshRemoteSession(parsed.refreshToken);
      if (refreshed.ok && refreshed.data) {
        await writeSecureItem(storageKeys.session, JSON.stringify(refreshed.data));
        return refreshed.data;
      }
    }
    await deleteSecureItem(storageKeys.session);
    return null;
  }

  // Re-validate against local registry when running in local-only mode.
  if (!isRemoteAuthConfigured) {
    const localRecord = localAccountsByEmail.get(parsed.user.email.toLowerCase());
    if (!localRecord || localRecord.user.id !== parsed.user.id) {
      // Session belonged to a previous process or cleared registry.
      await deleteSecureItem(storageKeys.session);
      return null;
    }
    return { ...parsed, user: { ...localRecord.user } };
  }

  return parsed;
}

async function refreshRemoteSession(refreshToken: string): Promise<AuthResult<AuthSession>> {
  const res = await safeFetchJson<unknown>("/v1/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok || !isValidSession(res.data)) {
    return { ok: false, error: res.message ?? "Session expired. Please sign in again." };
  }
  return { ok: true, data: res.data };
}

export async function registerAccount(
  firstName: string,
  lastName: string,
  email: string,
  password: string,
): Promise<AuthResult<AuthSession>> {
  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();
  const trimmedName = `${trimmedFirst} ${trimmedLast}`.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (trimmedFirst.length < 2) {
    return { ok: false, error: "Enter your first name (at least 2 characters)." };
  }
  const emailError = validateEmail(normalizedEmail);
  if (emailError) return { ok: false, error: emailError };
  const passwordError = validatePassword(password);
  if (passwordError) return { ok: false, error: passwordError };

  if (isRemoteAuthConfigured) {
    const res = await safeFetchJson<unknown>("/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        fullName: trimmedName,
        email: normalizedEmail,
        password,
      }),
    });
    if (!res.ok || !isValidSession(res.data)) {
      return { ok: false, error: res.message ?? "Could not create your account." };
    }
    await writeSecureItem(storageKeys.session, JSON.stringify(res.data));
    return { ok: true, data: res.data };
  }

  // Local in-memory registration mode
  if (localAccountsByEmail.has(normalizedEmail)) {
    return { ok: false, error: "An account with this email already exists." };
  }

  const now = new Date().toISOString();
  const user: UserProfile = {
    id: `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    fullName: trimmedName,
    firstName: trimmedFirst,
    lastName: trimmedLast,
    email: normalizedEmail,
    phoneCountryCode: "+91",
    avatarPreset: "sage",
    createdAt: now,
    updatedAt: now,
  };
  const salt = makeRandomToken("salt");
  localAccountsByEmail.set(normalizedEmail, {
    user,
    salt,
    passwordDigest: localDigest(password, salt),
  });

  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
  const session: AuthSession = {
    accessToken: makeRandomToken("tok"),
    refreshToken: null,
    expiresAt,
    user: { ...user },
  };
  localSessionsByToken.set(session.accessToken, { userId: user.id, expiresAt });
  await writeSecureItem(storageKeys.session, JSON.stringify(session));
  return { ok: true, data: session };
}

export async function signInAccount(
  email: string,
  password: string,
): Promise<AuthResult<AuthSession>> {
  const normalizedEmail = email.trim().toLowerCase();
  const emailError = validateEmail(normalizedEmail);
  if (emailError) return { ok: false, error: emailError };
  if (!password) return { ok: false, error: "Enter your password." };

  if (isRemoteAuthConfigured) {
    const res = await safeFetchJson<unknown>("/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: normalizedEmail, password }),
    });
    if (!res.ok || !isValidSession(res.data)) {
      return { ok: false, error: res.message ?? "Invalid email or password." };
    }
    await writeSecureItem(storageKeys.session, JSON.stringify(res.data));
    return { ok: true, data: res.data };
  }

  const record = localAccountsByEmail.get(normalizedEmail);
  if (!record || record.passwordDigest !== localDigest(password, record.salt)) {
    return { ok: false, error: "Invalid email or password." };
  }

  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
  const session: AuthSession = {
    accessToken: makeRandomToken("tok"),
    refreshToken: null,
    expiresAt,
    user: { ...record.user },
  };
  localSessionsByToken.set(session.accessToken, { userId: record.user.id, expiresAt });
  await writeSecureItem(storageKeys.session, JSON.stringify(session));
  return { ok: true, data: session };
}

export async function signOutAccount(session: AuthSession | null): Promise<void> {
  if (session && isRemoteAuthConfigured) {
    await safeFetchJson("/v1/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
  } else if (session) {
    localSessionsByToken.delete(session.accessToken);
  }
  await deleteSecureItem(storageKeys.session);
}

export async function requestPasswordReset(email: string): Promise<AuthResult<string>> {
  const normalizedEmail = email.trim().toLowerCase();
  const emailError = validateEmail(normalizedEmail);
  if (emailError) return { ok: false, error: emailError };

  if (isRemoteAuthConfigured) {
    const res = await safeFetchJson<unknown>("/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: normalizedEmail }),
    });
    if (!res.ok) return { ok: false, error: res.message ?? "Unable to send reset instructions." };
    return { ok: true, data: "If an account exists for that email, reset instructions have been sent." };
  }

  return {
    ok: true,
    data: "Password reset email requires the Daymark backend (POST /v1/auth/forgot-password). No email was sent in local mode.",
  };
}

export async function updateAccountProfile(
  session: AuthSession,
  patch: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    dateOfBirth?: string | null;
    phoneCountryCode?: string | null;
    phoneNumber?: string | null;
    avatarPreset?: AvatarPresetId;
    avatarUri?: string | null;
  },
): Promise<AuthResult<AuthSession>> {
  const existingParts = splitFullName(session.user.fullName);
  const nextFirstName =
    patch.firstName !== undefined
      ? patch.firstName.trim()
      : patch.fullName !== undefined
        ? splitFullName(patch.fullName).firstName
        : session.user.firstName ?? existingParts.firstName;
  const nextLastName =
    patch.lastName !== undefined
      ? patch.lastName.trim()
      : patch.fullName !== undefined
        ? splitFullName(patch.fullName).lastName
        : session.user.lastName ?? existingParts.lastName;
  const nextName =
    patch.firstName !== undefined || patch.lastName !== undefined
      ? `${nextFirstName} ${nextLastName}`.trim()
      : patch.fullName !== undefined
        ? patch.fullName.trim()
        : session.user.fullName;
  const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : session.user.email;
  const nextDob =
    patch.dateOfBirth !== undefined
      ? patch.dateOfBirth?.trim() || null
      : session.user.dateOfBirth ?? null;
  const nextPhoneCountryCode =
    patch.phoneCountryCode !== undefined
      ? patch.phoneCountryCode?.trim() || "+91"
      : session.user.phoneCountryCode ?? "+91";
  const nextPhone =
    patch.phoneNumber !== undefined
      ? patch.phoneNumber?.trim() || null
      : session.user.phoneNumber ?? null;
  const nextAvatar = patch.avatarPreset ?? session.user.avatarPreset;
  const nextAvatarUri =
    patch.avatarUri !== undefined ? patch.avatarUri : session.user.avatarUri ?? null;

  if (nextFirstName.length < 2) {
    return { ok: false, error: "First name must be at least 2 characters." };
  }
  const emailError = validateEmail(nextEmail);
  if (emailError) return { ok: false, error: emailError };
  if (nextDob) {
    const dobError = validateDateOfBirth(nextDob);
    if (dobError) return { ok: false, error: dobError };
  }
  if (nextPhone) {
    const phoneError = validatePhoneNumber(nextPhone);
    if (phoneError) return { ok: false, error: phoneError };
  }

  if (isRemoteAuthConfigured) {
    const res = await safeFetchJson<unknown>("/v1/users/me", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: JSON.stringify({
        fullName: nextName,
        firstName: nextFirstName,
        lastName: nextLastName,
        email: nextEmail,
        dateOfBirth: nextDob,
        phoneCountryCode: nextPhoneCountryCode,
        phoneNumber: nextPhone,
        avatarPreset: nextAvatar,
        avatarUri: nextAvatarUri,
      }),
    });
    if (!res.ok || !isValidUserProfile(res.data)) {
      return { ok: false, error: res.message ?? "Could not update profile." };
    }
    const nextSession: AuthSession = { ...session, user: res.data };
    await writeSecureItem(storageKeys.session, JSON.stringify(nextSession));
    return { ok: true, data: nextSession };
  }

  const oldEmail = session.user.email.toLowerCase();
  if (nextEmail !== oldEmail && localAccountsByEmail.has(nextEmail)) {
    return { ok: false, error: "That email address is already in use." };
  }
  const record = localAccountsByEmail.get(oldEmail);
  const updatedUser: UserProfile = {
    ...session.user,
    fullName: nextName,
    firstName: nextFirstName,
    lastName: nextLastName,
    email: nextEmail,
    dateOfBirth: nextDob,
    phoneCountryCode: nextPhoneCountryCode,
    phoneNumber: nextPhone,
    avatarPreset: nextAvatar,
    avatarUri: nextAvatarUri,
    updatedAt: new Date().toISOString(),
  };

  if (record) {
    if (nextEmail !== oldEmail) {
      localAccountsByEmail.delete(oldEmail);
    }
    localAccountsByEmail.set(nextEmail, { ...record, user: updatedUser });
  }

  const nextSession: AuthSession = { ...session, user: updatedUser };
  await writeSecureItem(storageKeys.session, JSON.stringify(nextSession));
  return { ok: true, data: nextSession };
}

export async function changeAccountPassword(
  session: AuthSession,
  currentPassword: string,
  newPassword: string,
): Promise<AuthResult<string>> {
  if (!currentPassword) {
    return { ok: false, error: "Enter your current password." };
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return { ok: false, error: passwordError };
  if (currentPassword === newPassword) {
    return { ok: false, error: "New password must be different from current password." };
  }

  if (isRemoteAuthConfigured) {
    const res = await safeFetchJson<unknown>("/v1/auth/change-password", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      return { ok: false, error: res.message ?? "Unable to update password." };
    }
    return { ok: true, data: "Password updated successfully." };
  }

  const emailKey = session.user.email.toLowerCase();
  const record = localAccountsByEmail.get(emailKey);
  if (!record || record.passwordDigest !== localDigest(currentPassword, record.salt)) {
    return { ok: false, error: "Current password is incorrect." };
  }

  const nextSalt = makeRandomToken("salt");
  localAccountsByEmail.set(emailKey, {
    ...record,
    salt: nextSalt,
    passwordDigest: localDigest(newPassword, nextSalt),
    user: { ...record.user, updatedAt: new Date().toISOString() },
  });
  return { ok: true, data: "Password updated for this session." };
}

export async function loadPreferencesForOwner(ownerId: string): Promise<UserPreferences> {
  const raw = await readSecureItem(storageKeys.preferencesForOwner(ownerId));
  if (!raw) return { ...DEFAULT_USER_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_USER_PREFERENCES, ...parsed };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export async function savePreferencesForOwner(
  ownerId: string,
  preferences: UserPreferences,
): Promise<void> {
  await writeSecureItem(
    storageKeys.preferencesForOwner(ownerId),
    JSON.stringify(preferences),
  );
}
