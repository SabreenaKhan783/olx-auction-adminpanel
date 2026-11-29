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

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;

    // 401 = no valid session. Forget the remembered session and send the admin
    // back to the login page.
    if (status === 401) {
      const store = useAuthStore.getState();
      store.clearUser();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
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
