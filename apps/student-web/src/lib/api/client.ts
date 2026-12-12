import { env } from '@/lib/env';
import { getAccessToken, refreshSession, useAuthStore } from '@/lib/auth/session';
import { asRecord } from './types';

/** Lỗi API đã chuẩn hóa từ format ABP { error: { message, details, code } }. */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: string;

  constructor(message: string, status: number, code?: string, details?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isAiNotConfigured(): boolean {
    return this.code === 'EnglishCenter:AiNotConfigured';
  }
}

export function parseApiError(status: number, payload: unknown): ApiError {
  const root = asRecord(payload);
  const error = asRecord(root['error']);
  const message =
    (typeof error['message'] === 'string' && error['message']) ||
    (typeof root['message'] === 'string' && (root['message'] as string)) ||
    `Request failed (${status})`;
  return new ApiError(
    message,
    status,
    typeof error['code'] === 'string' ? (error['code'] as string) : undefined,
    typeof error['details'] === 'string' ? (error['details'] as string) : undefined,
  );
}

let currentLocale = 'vi';
/** Providers cập nhật locale hiện tại để gửi Accept-Language đúng lựa chọn UI. */
export function setApiLocale(locale: string): void {
  currentLocale = locale;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** FormData cho upload audio AI. */
  formData?: FormData;
  query?: Record<string, string | number | boolean | undefined>;
  /** Không gắn Authorization (trang công khai). */
  anonymous?: boolean;
}

async function rawRequest(path: string, options: RequestOptions): Promise<Response> {
  const url = new URL(`${env.apiBaseUrl}/${path.replace(/^\//, '')}`);
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': currentLocale,
  };
  if (!options.anonymous) {
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  return fetch(url.toString(), { method: options.method ?? 'GET', headers, body });
}

/**
 * API client tập trung: gắn token + Accept-Language, refresh một lần khi 401,
 * map lỗi ABP thành ApiError. Mọi màn hình dùng qua endpoints.ts.
 */
/** Backend đôi khi trả HTTP 200 kèm code "409" (xung đột đồng thời khi GET tự tạo/cập nhật hồ sơ gamification). */
export function isConcurrencyPayload(payload: unknown): boolean {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      'code' in payload &&
      String((payload as { code: unknown }).code) === '409',
  );
}

const WRAP_ENVELOPE_KEYS = new Set(['code', 'message', 'details', 'result']);

/**
 * Envelope đóng gói của backend (AbpWrapper): thành công
 * {code:"0", message:"OK", result:<DTO>}, lỗi nghiệp vụ
 * {code:"ReferralSelfReferral"|"400"|..., message, details, result:null}
 * kèm HTTP 200. Chỉ nhận đúng shape envelope (mọi key thuộc 4 key trên)
 * để không nhầm DTO thật có field `code`. Trả ApiError cho envelope lỗi,
 * null nếu không phải envelope lỗi (thành công hoặc DTO thường).
 */
export function parseWrappedEnvelopeError(payload: unknown): ApiError | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const record = payload as Record<string, unknown>;
  if (typeof record['code'] !== 'string' || record['code'] === '0') return null;
  if (!Object.keys(record).every((key) => WRAP_ENVELOPE_KEYS.has(key))) return null;
  const code = record['code'];
  const status = /^\d{3}$/.test(code) ? Number(code) : 400;
  const message =
    typeof record['message'] === 'string' && record['message']
      ? record['message']
      : `Request failed (${status})`;
  return new ApiError(
    message,
    status,
    code,
    typeof record['details'] === 'string' ? record['details'] : undefined,
  );
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const isGet = !options.method || options.method === 'GET';
  // check-answer idempotent nhờ server khóa đáp án lần đầu (alreadyChecked).
  const retryablePost = /(start|check-in|check-answer)$/.test(path);
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await apiRequestOnce<T>(path, options);
    } catch (error) {
      // Chỉ retry GET (idempotent) khi xung đột đồng thời, tối đa 3 lần.
      if ((!isGet && !retryablePost) || attempt >= 3 || !(error instanceof ApiError) || error.status !== 409) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
}

async function apiRequestOnce<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let response: Response;
  try {
    response = await rawRequest(path, options);
  } catch {
    throw new ApiError('Network error', 0);
  }

  if (response.status === 401 && !options.anonymous && useAuthStore.getState().session) {
    const refreshed = await refreshSession();
    if (refreshed) {
      try {
        response = await rawRequest(path, options);
      } catch {
        throw new ApiError('Network error', 0);
      }
    }
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  if (!response.ok) throw parseApiError(response.status, payload);
  // Lỗi đóng gói về kèm HTTP 200 (vd tự giới thiệu bạn bè): phải throw để
  // UI hiện message tiếng Việt, không gỡ result null thành "thành công".
  const wrappedError = parseWrappedEnvelopeError(payload);
  if (wrappedError) throw wrappedError;
  // ABP wrap: { code, message, result } — gỡ result cho UI.
  if (payload && typeof payload === 'object' && 'result' in payload && 'code' in payload) {
    return (payload as { result: T }).result;
  }
  return payload as T;
}

export const api = {
  get: <T = unknown>(path: string, query?: RequestOptions['query']) =>
    apiRequest<T>(path, { query }),
  post: <T = unknown>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
  put: <T = unknown>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PUT', body: body ?? {} }),
  delete: <T = unknown>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
  postForm: <T = unknown>(path: string, formData: FormData) =>
    apiRequest<T>(path, { method: 'POST', formData }),
  getAnonymous: <T = unknown>(path: string, query?: RequestOptions['query']) =>
    apiRequest<T>(path, { query, anonymous: true }),
  postAnonymous: <T = unknown>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {}, anonymous: true }),
};
