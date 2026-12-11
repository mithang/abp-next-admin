/**
 * Kiểu dữ liệu API English Center (CONTRACT.md).
 * Backend đang được xây song song nên DTO dùng dạng "record mở" kèm helper
 * đọc trường có fallback tên (name/title, hearts/tim...) để UI không vỡ
 * khi tên trường chi tiết khác dự kiến. JSON camelCase, list ABP {totalCount, items}.
 */

export type ApiRecord = Record<string, unknown>;

export interface PagedResult<T = ApiRecord> {
  totalCount: number;
  items: T[];
}

export function asRecord(value: unknown): ApiRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ApiRecord)
    : {};
}

/** Chuẩn hóa mọi dạng list: mảng thuần, {items}, {data}... thành mảng record. */
export function asList(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.map(asRecord);
  const record = asRecord(value);
  for (const key of ['items', 'data', 'results', 'questions', 'children']) {
    if (Array.isArray(record[key])) return (record[key] as unknown[]).map(asRecord);
  }
  return [];
}

export function str(record: ApiRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
    if (typeof value === 'number') return String(value);
  }
  return undefined;
}

export function num(record: ApiRecord, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && !Number.isNaN(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

export function bool(record: ApiRecord, ...keys: string[]): boolean | undefined {
  for (const key of keys) {
    if (typeof record[key] === 'boolean') return record[key] as boolean;
  }
  return undefined;
}

export function list(record: ApiRecord, ...keys: string[]): ApiRecord[] {
  for (const key of keys) {
    if (Array.isArray(record[key])) return (record[key] as unknown[]).map(asRecord);
  }
  return [];
}

export function idOf(record: ApiRecord): string {
  return str(record, 'id', 'guid', 'code') ?? '';
}

export function titleOf(record: ApiRecord): string {
  return str(record, 'name', 'title', 'displayName', 'label', 'text') ?? '—';
}

/** Trạng thái khóa/hoàn thành của chương trong learning/path. */
export function chapterState(record: ApiRecord): 'locked' | 'completed' | 'inProgress' | 'open' {
  const status = (str(record, 'status', 'state') ?? '').toLowerCase();
  if (bool(record, 'isLocked', 'locked') || status.includes('lock')) return 'locked';
  if (
    bool(record, 'isCompleted', 'completed') ||
    status.includes('complet') ||
    status.includes('done')
  ) {
    return 'completed';
  }
  if (status.includes('progress') || (num(record, 'progressPercent', 'progress') ?? 0) > 0) {
    return 'inProgress';
  }
  return 'open';
}
