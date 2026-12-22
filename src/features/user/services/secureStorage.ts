import { requireOptionalNativeModule } from "expo-modules-core";

interface SecureStoreModule {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const SESSION_KEY = "daymark.auth.session.v1";
const PREFS_KEY_PREFIX = "daymark.user.prefs.v1.";

// In-memory fallback used when ExpoSecureStore is unavailable (e.g., Expo Go without rebuild).
// Passwords are NEVER stored here or in SecureStore.
const memoryStore = new Map<string, string>();

let cachedModule: SecureStoreModule | null | undefined;

function getSecureStore(): SecureStoreModule | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    const native = requireOptionalNativeModule("ExpoSecureStore");
    if (!native) {
      cachedModule = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-secure-store") as SecureStoreModule;
    if (
      typeof mod?.getItemAsync === "function" &&
      typeof mod?.setItemAsync === "function" &&
      typeof mod?.deleteItemAsync === "function"
    ) {
      cachedModule = mod;
      return cachedModule;
    }
  } catch {
    // Module unavailable in this runtime.
  }
  cachedModule = null;
  return null;
}

export function isHardwareSecureStorageAvailable(): boolean {
  return getSecureStore() !== null;
}

export async function readSecureItem(key: string): Promise<string | null> {
  const store = getSecureStore();
  if (store) {
    try {
      return await store.getItemAsync(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  return memoryStore.get(key) ?? null;
}

export async function writeSecureItem(key: string, value: string): Promise<void> {
  const store = getSecureStore();
  if (store) {
    try {
      await store.setItemAsync(key, value);
      return;
    } catch {
      // Fallback safely to memory when keystore write fails.
    }
  }
  memoryStore.set(key, value);
}

export async function deleteSecureItem(key: string): Promise<void> {
  const store = getSecureStore();
  if (store) {
    try {
      await store.deleteItemAsync(key);
    } catch {
      // Ignore cleanup error and clear fallback below.
    }
  }
  memoryStore.delete(key);
}

export const storageKeys = {
  session: SESSION_KEY,
  preferencesForOwner: (ownerId: string) => `${PREFS_KEY_PREFIX}${ownerId || "guest"}`,
};
