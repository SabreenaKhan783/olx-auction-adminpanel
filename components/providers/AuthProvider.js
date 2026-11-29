'use client';

import { useEffect } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';

/**
 * Auth provider.
 *
 * Startup order matters:
 * 1. Restore the remembered session from localStorage so the panel is not
 *    flickered to /login before the first paint.
 * 2. Revalidate with /auth/me. Success = live backend session. Failure:
 *    - 401/403  = real logout (cleared session).
 *    - network  = keep the remembered session (backend unreachable), but do
 *      not send the admin back to /login while the server is down.
 */
export default function AuthProvider({ children }) {
  const setUser = useAuthStore((s) => s.setUser);
  const clearUser = useAuthStore((s) => s.clearUser);

  useEffect(() => {
    let active = true;

    const cached = useAuthStore.getState().restoreSession();

    api
      .get('/auth/me')
      .then((res) => {
        if (!active) return;
        setUser(res.data);
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        // Server+session really ended -> log out.
        if (status === 401 || status === 403) {
          clearUser();
        } else if (cached) {
          // Backend temporarily down: keep the remembered session alive.
          useAuthStore.getState().setLoading(false);
        } else {
          clearUser();
        }
      });

    return () => {
      active = false;
    };
  }, [setUser, clearUser]);

  return children;
}
