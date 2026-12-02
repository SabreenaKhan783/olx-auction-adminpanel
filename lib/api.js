/**
 * API client.
 *
 * The panel proxies every `/api/*` request through Next.js (`next.config` >
 * rewrites). Serving the backend from the same origin as the panel fixes the
 * classic "logged out on every page" loop that happens when the admin panel is
 * opened on a different host (127.0.0.1, LAN IP) while the API lives on
 * localhost — browsers would otherwise treat the API as cross-site, block the
 * HttpOnly cookie, and force a fresh login.
 */
import axios from 'axios';
import useAuthStore from '@/store/authStore';

// Same-origin proxy. Do not point this at the external backend URL: the
// browser must talk to this server, not the API server, so the login cookie
// stays attached to the panel's origin.
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    // Marks every panel request so the backend uses the dedicated
    // `admin_token` cookie instead of the customer site's `token` cookie.
    'x-panel': 'admin',
  },
});

// Console logging for backend calls. Enabled by default in development; set
// NEXT_PUBLIC_API_LOG=0 to silence it, or =1 to enable in production builds.
const API_LOG_ENABLED =
  typeof window !== 'undefined' &&
  (process.env.NEXT_PUBLIC_API_LOG === '1' ||
    (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_API_LOG !== '0'));

const logRequest = (config) => {
  if (!API_LOG_ENABLED) return config;
  config._logStart = Date.now();
  return config;
};

const logResponse = (res) => {
  if (API_LOG_ENABLED) {
    const ms = Date.now() - (res.config._logStart || Date.now());
    console.groupCollapsed(
      `%cAPI %c${res.config.method?.toUpperCase()} ${res.config.url}%c ${res.status} ${ms}ms`,
      'color:#6b7280',
      'color:#111827;font-weight:600',
      'color:#059669'
    );
    console.log('Request data:', res.config.data);
    console.log('Response:', res.data);
    console.groupEnd();
  }
  return res;
};

const logError = (err) => {
  if (API_LOG_ENABLED) {
    const config = err.config || {};
    const ms = config._logStart ? Date.now() - config._logStart : 0;
    console.groupCollapsed(
      `%cAPI %c${config.method?.toUpperCase()} ${config.url}%c ${err.response?.status || 'ERR'} ${ms}ms`,
      'color:#6b7280',
      'color:#111827;font-weight:600',
      'color:#dc2626'
    );
    console.log('Request data:', config.data);
    console.log('Response:', err.response?.data ?? err.message);
    console.groupEnd();
  }
};

api.interceptors.request.use(logRequest);

api.interceptors.response.use(
  (res) => {
    logResponse(res);
    return res;
  },
  (err) => {
    logError(err);

    const status = err.response?.status;

    // 401 = no valid session. Forget the remembered session; the panel layout
    // watches the auth store and redirects to /login on its own.
    if (status === 401) {
      useAuthStore.getState().clearUser();
      return Promise.reject(err);
    }

    // 403 means "authenticated but not allowed". Keep the session and surface
    // the error instead of throwing the admin back to the login screen.
    if (status === 403) {
      return Promise.reject(err);
    }

    return Promise.reject(err);
  }
);

export default api;
