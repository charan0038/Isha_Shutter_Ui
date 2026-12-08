import axios, { type InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://isha-shutter-api.onrender.com/api';
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveApiAssetUrl(path?: string | null): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/uploads/')) return `${API_ORIGIN}${path}`;
  return path;
}

const api = axios.create({
  baseURL: API_BASE_URL,
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string | null> | null = null;

export function clearAuthStorage() {
  localStorage.removeItem('isha_token');
  localStorage.removeItem('isha_refresh_token');
  localStorage.removeItem('isha_user');
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem('isha_refresh_token');
  if (!refreshToken) return null;

  refreshPromise = axios
    .post<{
      token: string;
      refreshToken?: string;
      user?: unknown;
    }>(`${API_BASE_URL}/auth/refresh`, { refreshToken })
    .then(({ data }) => {
      if (!data?.token) return null;
      localStorage.setItem('isha_token', data.token);
      if (data.refreshToken) {
        localStorage.setItem('isha_refresh_token', data.refreshToken);
      }
      if (data.user) {
        localStorage.setItem('isha_user', JSON.stringify(data.user));
      }
      return data.token;
    })
    .catch((err) => {
      // Only wipe tokens when the server explicitly rejects the refresh token (401/403)
      if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
        clearAuthStorage();
      }
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('isha_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config as RetryableRequestConfig | undefined;
    const url = originalRequest?.url || '';

    if (
      err.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/refresh') &&
      !url.includes('/auth/logout')
    ) {
      originalRequest._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }

      if (!localStorage.getItem('isha_refresh_token')) {
        clearAuthStorage();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(err);
  }
);

export function getApiError(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; title?: string } | undefined;
    return data?.message || data?.title || err.message || fallback;
  }
  return fallback;
}

export default api;
