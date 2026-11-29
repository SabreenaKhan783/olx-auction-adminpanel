import { create } from 'zustand';

/**
 * Admin auth store.
 *
 * Session model
 * -------------
 * - The real session lives in the httpOnly `token` cookie on the backend.
 * - The frontend only remembers the *profile* (id/name/email/role) in localStorage
 *   so a full page reload or a direct URL doesn't bounce the admin back to /
 *   login while the session is still valid.
 * - The `token` cookie is the source of truth for the backend. Because the panel
 *   now proxies `/api` through Next.js, the cookie is same-origin everywhere the
 *   panel is opened (127.0.0.1, LAN IP, localhost) and it is shared between
 *   ports, so there is no repeat login when moving between pages.
 */

const SESSION_KEY = 'olx-admin-session';
const EMAIL_KEY = 'olx-admin-email';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // matches the backend cookie lifetime

function isClient() {
  return typeof window !== 'undefined';
}

function loadSession() {
  if (!isClient()) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const valid =
      parsed &&
      parsed.user &&
      typeof parsed.user === 'object' &&
      parsed.user.role === 'admin' &&
      typeof parsed.savedAt === 'number' &&
      Date.now() - parsed.savedAt <= SESSION_TTL_MS;
    if (!valid) {
      localStorage.removeItem(SESSION_KEY);
    }
    return valid ? parsed.user : null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  if (!isClient()) return;
  try {
    const saved = {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      savedAt: Date.now(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(saved));
  } catch {
    // Storage can be full or disabled (private mode). The httpOnly cookie still
    // keeps the real session alive, so this is best-effort only.
  }
}

function clearSession() {
  if (isClient()) {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(EMAIL_KEY);
    } catch {
      // ignore
    }
  }
}

const useAuthStore = create((set) => ({
  user: null,
  loading: true,

  /** Set the live admin and remember it so reloads do not log them out. */
  setUser: (user) => {
    saveSession(user);
    set({ user, loading: false });
  },

  /** Restore a remembered session without waiting for the API. */
  restoreSession: () => {
    const cached = loadSession();
    if (cached) {
      set({ user: cached, loading: false });
    }
    return !!cached;
  },

  setLoading: (loading) => set({ loading }),

  /** Log out: forget the remembered session and clear the local copy. */
  clearUser: () => {
    clearSession();
    set({ user: null, loading: false });
  },
}));

export default useAuthStore;
