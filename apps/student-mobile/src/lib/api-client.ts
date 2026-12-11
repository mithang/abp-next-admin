import { apiUrl } from './config';
import i18n from '../i18n';
import {
  fallbackMessage,
  isWrappedEnvelope,
  parseApiError,
  parseWrappedError,
  toApiError,
  type ApiError,
  type WrappedEnvelope,
} from './errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Query params; undefined/null bị bỏ qua. ABP dùng skipCount/maxResultCount/sorting. */
  params?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** Token provider được auth store inject vào, tránh circular import. */
let tokenProvider: (() => Promise<string | null>) | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setTokenProvider(fn: (() => Promise<string | null>) | null) {
  tokenProvider = fn;
}
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

/**
 * Token hiện tại cho các client không dùng apiRequest (vd SSE chat, vốn
 * không parse JSON). Chỉ trả token, không log hay lưu thêm ở đâu khác.
 */
export function getApiToken(): Promise<string | null> {
  return tokenProvider ? tokenProvider() : Promise.resolve(null);
}

function buildQuery(params?: RequestOptions['params']): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) search.append(key, String(value));
  }
  const q = search.toString();
  return q ? `?${q}` : '';
}

/**
 * Ghép path API từ base + các segment, mỗi segment đi qua encodeURIComponent.
 * Dùng thay cho nội suy `${...}` trực tiếp vào template path: quên encode làm
 * vỡ route khi id/name chứa dấu / hoặc khoảng trắng (vd tên permission, culture).
 * Segment tĩnh ('items', 'revoke', 'resend'...) đi qua encode vẫn giữ nguyên vì
 * chỉ chứa ký tự [A-Za-z0-9-], nên gọi chung một hàm cho cả segment động và tĩnh.
 * Base có dấu / cuối sẽ được lược để không tạo '//'.
 */
export function apiPath(base: string, ...segments: (string | number)[]): string {
  const cleanBase = base.replace(/\/+$/, '');
  return segments.reduce<string>(
    (acc, segment) => `${acc}/${encodeURIComponent(String(segment))}`,
    cleanBase,
  );
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const isGet = !options.method || options.method === 'GET';
  const retryablePost = /(start|check-in)$/.test(path);
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await apiRequestOnce<T>(path, options);
    } catch (error) {
      // Backend GET tự tạo/cập nhật hồ sơ gamification có thể trả 409 khi
      // nhiều màn gọi song song; GET idempotent nên retry ngắn.
      const status = (error as { status?: number })?.status;
      if ((!isGet && !retryablePost) || attempt >= 3 || status !== 409) throw error;
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
}

async function apiRequestOnce<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params, signal, timeoutMs = 30000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const token = tokenProvider ? await tokenProvider() : null;
    const response = await fetch(`${apiUrl(path)}${buildQuery(params)}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        // Động theo lựa chọn UI; mặc định tiếng Việt.
        'Accept-Language': i18n.language?.startsWith('en') ? 'en' : 'vi',
        // Backend AllInOne bật AbpWrapper nên mặc định đóng gói mọi kết quả
        // vào envelope {code, message, result} kèm HTTP 200 (kể cả lỗi).
        // Header này (AbpHttpWrapConsts.AbpDontWrapResult — chính proxy
        // HttpClient nội bộ của backend cũng gửi) yêu cầu backend trả DTO
        // thô + lỗi ABP chuẩn (có HTTP status thật và validationErrors).
        // Nếu envelope vẫn về (header bị lược), khối dưới vẫn xử lý đúng.
        _AbpDontWrapResult: 'true',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    const parsed: unknown = text ? JSON.parse(text) : null;
    // Envelope đóng gói (xem errors.ts): tín hiệu chính là header
    // _AbpWrapResult=true, fallback là đúng shape {code, message?, details?, result?}.
    // Xử lý TRƯỚC kiểm tra response.ok vì lỗi đóng gói về kèm HTTP 200.
    const wrapHeader = response.headers?.get?.('_AbpWrapResult');
    const headerWrapped =
      typeof wrapHeader === 'string' && wrapHeader.toLowerCase().includes('true');
    const envelope: WrappedEnvelope | null =
      headerWrapped || isWrappedEnvelope(parsed) ? (parsed as WrappedEnvelope) : null;
    if (envelope && typeof envelope.code === 'string') {
      if (envelope.code === '0') {
        // Thành công đóng gói: trả đúng DTO trong result (có thể undefined
        // khi backend lược result null — tương đương 204 cho mutation void).
        return envelope.result as T;
      }
      const err = parseWrappedError(envelope);
      if (err.status === 401) unauthorizedHandler?.();
      throw err;
    }
    if (!response.ok) {
      const err = parseApiError(response.status, parsed);
      if (response.status === 401) unauthorizedHandler?.();
      throw err;
    }
    return parsed as T;
  } catch (error) {
    if ((error as ApiError)?.kind) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw {
        kind: 'timeout',
        message: fallbackMessage('timeout'),
      } satisfies ApiError;
    }
    throw toApiError(error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * POST multipart/form-data (upload tệp): KHÔNG tự đặt Content-Type để
 * fetch/RN tự sinh boundary; các xử lý còn lại giống hệt apiRequest
 * (token, _AbpDontWrapResult, envelope, 401 → unauthorizedHandler).
 * Timeout mặc định dài hơn (120s) vì upload tệp lớn hơn JSON thường.
 * Dùng cho endpoint nhận IRemoteStreamContent của ABP (vd blob file).
 */
export async function apiUploadMultipart<T>(
  path: string,
  form: FormData,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const { timeoutMs = 120000, signal } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const token = tokenProvider ? await tokenProvider() : null;
    const response = await fetch(apiUrl(path), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Language': i18n.language?.startsWith('en') ? 'en' : 'vi',
        _AbpDontWrapResult: 'true',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    const parsed: unknown = text ? JSON.parse(text) : null;
    const wrapHeader = response.headers?.get?.('_AbpWrapResult');
    const headerWrapped =
      typeof wrapHeader === 'string' && wrapHeader.toLowerCase().includes('true');
    const envelope: WrappedEnvelope | null =
      headerWrapped || isWrappedEnvelope(parsed) ? (parsed as WrappedEnvelope) : null;
    if (envelope && typeof envelope.code === 'string') {
      if (envelope.code === '0') {
        return envelope.result as T;
      }
      const err = parseWrappedError(envelope);
      if (err.status === 401) unauthorizedHandler?.();
      throw err;
    }
    if (!response.ok) {
      const err = parseApiError(response.status, parsed);
      if (response.status === 401) unauthorizedHandler?.();
      throw err;
    }
    return parsed as T;
  } catch (error) {
    if ((error as ApiError)?.kind) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw {
        kind: 'timeout',
        message: fallbackMessage('timeout'),
      } satisfies ApiError;
    }
    throw toApiError(error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Kiểu phân trang chuẩn ABP: { totalCount, items }. */
export interface PagedResult<T> {
  totalCount: number;
  items: T[];
}

export interface ListResult<T> {
  items: T[];
}

export interface PagedRequest {
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
  filter?: string;
}
