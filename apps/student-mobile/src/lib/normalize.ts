/**
 * Chuẩn hoá DTO backend một cách phòng thủ: CONTRACT chốt route/shape phân
 * trang ABP nhưng tên field chi tiết do backend agent quyết; UI đọc nhiều
 * biến thể tên field phổ biến thay vì vỡ khi một field đổi tên.
 */
export type AnyRecord = Record<string, unknown>;

export function asRecord(value: unknown): AnyRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as AnyRecord)
    : {};
}

/** Lấy mảng từ: [], {items}, {result}, {data}, {questions}, {cards}... */
export function asArray(value: unknown, ...keys: string[]): AnyRecord[] {
  if (Array.isArray(value)) return value.map(asRecord);
  const rec = asRecord(value);
  for (const key of [...keys, 'items', 'result', 'data', 'questions', 'cards', 'options', 'answers', 'children', 'units', 'chapters', 'stages', 'tasks', 'missions', 'entries', 'rows']) {
    const v = rec[key];
    if (Array.isArray(v)) return v.map(asRecord);
    if (v && typeof v === 'object') {
      const nested = asArray(v, ...keys);
      if (nested.length) return nested;
    }
  }
  return [];
}

export function pickStr(rec: AnyRecord, keys: string[], fallback = ''): string {
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === 'string' && v.trim()) return v;
    if (typeof v === 'number') return String(v);
  }
  return fallback;
}

export function pickNum(rec: AnyRecord, keys: string[], fallback = 0): number {
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() && !Number.isNaN(Number(v))) return Number(v);
  }
  return fallback;
}

export function pickBool(rec: AnyRecord, keys: string[], fallback = false): boolean {
  for (const k of keys) {
    if (typeof rec[k] === 'boolean') return rec[k] as boolean;
  }
  return fallback;
}

export function idOf(rec: AnyRecord): string {
  return pickStr(rec, ['id', 'Id', 'guid', 'code']);
}

export function titleOf(rec: AnyRecord, fallback = ''): string {
  return pickStr(
    rec,
    ['title', 'name', 'displayName', 'questionText', 'text', 'content', 'prompt', 'word', 'description'],
    fallback,
  );
}

export function formatMoney(value: number, language: string): string {
  try {
    return new Intl.NumberFormat(language.startsWith('en') ? 'en-US' : 'vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value.toLocaleString()} ₫`;
  }
}

export function formatDate(value: string, language: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
