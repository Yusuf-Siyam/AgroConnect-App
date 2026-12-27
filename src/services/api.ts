import { create as createApiClient, isAxiosError } from 'axios';

import { env } from '@/config/env';
import {
  createOfflineWriteError,
  isWriteBlocked,
  isWriteMethod,
} from '@/features/offline/networkStatus';
import type { UserProfile } from '@/types/user';

type TokenProvider = () => Promise<string | null>;
type UnauthorizedHandler = () => void;

let tokenProvider: TokenProvider = async () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setAuthTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

/** The provider owns session cleanup; the API client only reports the 401. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function isUnauthorizedError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 401;
}

export function notifyUnauthorized(error: unknown): void {
  if (isUnauthorizedError(error)) unauthorizedHandler?.();
}

export const api = createApiClient({
  baseURL: env.apiBaseUrl || undefined,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  if (isWriteMethod(config.method) && isWriteBlocked()) {
    throw createOfflineWriteError(config.method);
  }

  const token = await tokenProvider();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (__DEV__) {
    console.info('[api] request', {
      method: config.method?.toUpperCase(),
      url: config.url,
      tokenPresent: Boolean(token),
      hasAuthorizationHeader: Boolean(config.headers.Authorization),
    });
  }
  if (!token && __DEV__) {
    console.warn('[api] missing auth token', {
      method: config.method?.toUpperCase(),
      url: config.url,
    });
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    notifyUnauthorized(error);
    return Promise.reject(error);
  },
);

export type ApiError = {
  code: string;
  message: string;
  /** Set only on duplicate AI photo suggestions so the UI can reopen the saved result. */
  diagnosisId?: string;
};

export function toApiError(error: unknown): ApiError {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { code?: string; message?: string; diagnosisId?: string } }
      | undefined;
    const apiError = {
      code: data?.error?.code ?? (error.response ? `HTTP_${error.response.status}` : 'NETWORK_ERROR'),
      message: data?.error?.message ?? error.message,
      ...(typeof data?.error?.diagnosisId === 'string' ? { diagnosisId: data.error.diagnosisId } : {}),
    };
    if (__DEV__) {
      console.warn('[api] request failed', {
        method: error.config?.method?.toUpperCase(),
        url: error.config?.url,
        status: error.response?.status,
        code: apiError.code,
      });
    }
    return apiError;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return {
      code: error.code,
      message: 'message' in error && typeof error.message === 'string' ? error.message : error.code,
      ...('diagnosisId' in error && typeof error.diagnosisId === 'string'
        ? { diagnosisId: error.diagnosisId }
        : {}),
    };
  }

  return { code: 'UNKNOWN_ERROR', message: 'Unknown error' };
}

export function assertApiConfigured(): void {
  if (!env.isApiConfigured) {
    throw Object.assign(new Error('API base URL is not configured'), { code: 'api/not-configured' });
  }
}

export async function fetchMyProfile(): Promise<UserProfile> {
  assertApiConfigured();
  const { data } = await api.get<UserProfile>('/api/auth/me');
  return data;
}

export type ProfileUpdate = {
  displayName?: string;
  phoneNumber?: string;
  district?: string;
  preferredLanguage?: 'bn' | 'en';
};

export async function patchMyProfile(update: ProfileUpdate): Promise<UserProfile> {
  assertApiConfigured();
  const { data } = await api.patch<UserProfile>('/api/auth/profile', update);
  return data;
}
