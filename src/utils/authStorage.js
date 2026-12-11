import { isValidRole } from './roles.js';

const STORAGE_KEY = 'findesk_auth_session';

// In-memory store (primary read path; synced to sessionStorage only — never localStorage)
let memorySession = null;

function getSafeSessionStorage() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function isSessionExpired(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return true;
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return true;
  return nowMs >= expiryMs;
}

export function getRemainingMs(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return 0;
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return 0;
  return Math.max(0, expiryMs - nowMs);
}

export function saveAuthSession(session) {
  memorySession = { ...session };
  const storage = getSafeSessionStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(memorySession));
    } catch {
      // Fall back to memory-only if sessionStorage quota is unavailable
    }
  }
}

export function loadAuthSession() {
  if (memorySession) {
    return { ...memorySession };
  }

  const storage = getSafeSessionStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.name === 'string' &&
      typeof parsed.expiresAt === 'string' &&
      isValidRole(parsed.role)
    ) {
      memorySession = {
        token: parsed.token,
        role: parsed.role,
        name: parsed.name,
        expiresAt: parsed.expiresAt,
      };
      return { ...memorySession };
    }
  } catch {
    clearAuthSession();
  }
  return null;
}

export function getAuthToken() {
  const session = loadAuthSession();
  return session ? session.token : null;
}

export function clearAuthSession() {
  memorySession = null;
  const storage = getSafeSessionStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
