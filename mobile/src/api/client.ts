import axios, {AxiosError} from 'axios';
import {DEFAULT_API_BASE_URL, REQUEST_TIMEOUT_MS} from '../config/env';
import {getApiBaseUrl, getToken} from '../storage/tokenStorage';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: DEFAULT_API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async config => {
  const [baseUrl, token] = await Promise.all([getApiBaseUrl(), getToken()]);
  config.baseURL = baseUrl;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  response => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? '';

    if (status === 401 && !requestUrl.includes('/auth/login')) {
      unauthorizedHandler?.();
    }

    return Promise.reject(error);
  },
);

interface LaravelErrorPayload {
  message?: string;
  errors?: Record<string, string[]>;
}

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as LaravelErrorPayload | undefined;

    if (data?.errors) {
      const firstField = Object.keys(data.errors)[0];
      const firstMessage = firstField ? data.errors[firstField]?.[0] : undefined;
      if (firstMessage) {
        return firstMessage;
      }
    }

    if (data?.message) {
      return data.message;
    }

    if (error.code === 'ECONNABORTED') {
      return 'Tiempo de espera agotado al conectar con el servidor Laravel.';
    }

    if (!error.response) {
      return 'No se pudo conectar con el servidor. Verifica que Laravel esté corriendo y la URL sea correcta.';
    }

    return `Error del servidor (${error.response.status}).`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Ocurrió un error inesperado.';
}
