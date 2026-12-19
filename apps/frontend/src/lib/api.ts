import axios, { AxiosError, AxiosRequestConfig } from 'axios';

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
const LEGACY_ACCESS_TOKEN_KEY = 'bva_access_token';
let accessToken: string | null = null;

try {
  localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
} catch {
  // Storage can be unavailable in private browsing or tests.
}

export function getAccessToken(): string | null {
  return accessToken;
}
export function setAccessToken(token: string) {
  accessToken = token;
}
export function clearAccessToken() {
  accessToken = null;
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true, timeout: 10000 })
      .then((res) => {
        const token = res.data?.data?.accessToken as string | undefined;
        if (token) setAccessToken(token);
        return token ?? null;
      })
      .catch(() => {
        clearAccessToken();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/refresh');
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers = original.headers ?? {};
        (original.headers as Record<string, string>).Authorization = `Bearer ${token}`;
        return api(original);
      }
      window.dispatchEvent(new CustomEvent('bva:unauthorized'));
    }
    return Promise.reject(error);
  },
);

interface Envelope<T> {
  success: boolean;
  data: T;
}

export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await api.request<Envelope<T> | T>(config);
  const body = response.data;
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return (body as Envelope<T>).data;
  }
  return body as T;
}

export async function requestText(config: AxiosRequestConfig): Promise<string> {
  const response = await api.request<string>({ ...config, responseType: 'text' });
  return typeof response.data === 'string' ? response.data : String(response.data);
}

export const http = {
  get: <T>(url: string, params?: Record<string, unknown>) => request<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown) => request<T>({ method: 'POST', url, data }),
  put: <T>(url: string, data?: unknown) => request<T>({ method: 'PUT', url, data }),
  patch: <T>(url: string, data?: unknown) => request<T>({ method: 'PATCH', url, data }),
  delete: <T>(url: string) => request<T>({ method: 'DELETE', url }),
};
