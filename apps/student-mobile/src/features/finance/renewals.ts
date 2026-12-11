import { asArray, pickBool, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * Nhắc tái đăng ký / gia hạn (B1).
 * GET api/english-center/renewals/my →
 * { items: [{ id, sourceType, studentName, className, courseName, planName,
 *   endDate, daysRemaining, remainingSessions, bucket, suggestedAmount,
 *   hasRenewalInvoice, renewalInvoiceCode, renewalInvoiceStatus }] }
 * Parse phòng thủ như các DTO khác: field thiếu/null không làm vỡ màn hình.
 */
export type RenewalSourceType = 'class' | 'membership';
export type RenewalBucket = 'overdue' | 'd7' | 'd14' | 'd30';

export interface RenewalItem {
  id: string;
  sourceType: RenewalSourceType;
  studentName: string;
  className: string;
  courseName: string;
  planName: string;
  endDate: string;
  daysRemaining: number | null;
  remainingSessions: number | null;
  bucket: RenewalBucket;
  suggestedAmount: number | null;
  hasRenewalInvoice: boolean;
  renewalInvoiceCode: string;
  renewalInvoiceStatus: string;
}

const BUCKETS: RenewalBucket[] = ['overdue', 'd7', 'd14', 'd30'];

/** Số có thể null/thiếu từ backend → null thay vì 0 gây hiểu nhầm. */
function pickNumOrNull(rec: AnyRecord, keys: string[]): number | null {
  const value = pickNum(rec, keys, Number.NaN);
  return Number.isFinite(value) ? value : null;
}

export function bucketFromDays(daysRemaining: number | null): RenewalBucket {
  if (daysRemaining === null) return 'd30';
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 7) return 'd7';
  if (daysRemaining <= 14) return 'd14';
  return 'd30';
}

export function parseRenewalItem(rec: AnyRecord): RenewalItem | null {
  const daysRemaining = pickNumOrNull(rec, ['daysRemaining']);
  const rawBucket = pickStr(rec, ['bucket']).toLowerCase() as RenewalBucket;
  const invoiceCode = pickStr(rec, ['renewalInvoiceCode', 'invoiceCode']);
  const item: RenewalItem = {
    id: pickStr(rec, ['id', 'Id']),
    sourceType: pickStr(rec, ['sourceType']).toLowerCase().includes('member')
      ? 'membership'
      : 'class',
    studentName: pickStr(rec, ['studentName']),
    className: pickStr(rec, ['className']),
    courseName: pickStr(rec, ['courseName']),
    planName: pickStr(rec, ['planName']),
    endDate: pickStr(rec, ['endDate', 'endsAt', 'expiresAt']),
    daysRemaining,
    remainingSessions: pickNumOrNull(rec, ['remainingSessions']),
    bucket: BUCKETS.includes(rawBucket) ? rawBucket : bucketFromDays(daysRemaining),
    suggestedAmount: pickNumOrNull(rec, ['suggestedAmount', 'amount']),
    hasRenewalInvoice: pickBool(rec, ['hasRenewalInvoice']) || Boolean(invoiceCode),
    renewalInvoiceCode: invoiceCode,
    renewalInvoiceStatus: pickStr(rec, ['renewalInvoiceStatus', 'invoiceStatus']),
  };
  // Bản ghi rỗng hoàn toàn (không id, không tên, không ngày) thì bỏ qua.
  if (!item.id && !item.className && !item.planName && !item.courseName && !item.endDate) {
    return null;
  }
  return item;
}

/** Ưu tiên hiển thị: quá hạn → 7 ngày → 14 ngày → 30 ngày, rồi ít ngày còn lại nhất. */
export function sortRenewals(items: RenewalItem[]): RenewalItem[] {
  return [...items].sort((a, b) => {
    const byBucket = BUCKETS.indexOf(a.bucket) - BUCKETS.indexOf(b.bucket);
    if (byBucket !== 0) return byBucket;
    return (
      (a.daysRemaining ?? Number.MAX_SAFE_INTEGER) - (b.daysRemaining ?? Number.MAX_SAFE_INTEGER)
    );
  });
}

export function parseRenewals(data: unknown): RenewalItem[] {
  return sortRenewals(
    asArray(data, 'items', 'renewals')
      .map(parseRenewalItem)
      .filter((item): item is RenewalItem => item !== null),
  );
}

/**
 * Map trạng thái hóa đơn gia hạn (chuỗi enum backend, nhiều biến thể)
 * sang key i18n; trạng thái lạ trả null để UI hiển thị nguyên văn.
 */
export function invoiceStatusKey(status: string): string | null {
  const normalized = status.toLowerCase().replace(/[^a-z]/g, '');
  if (!normalized) return null;
  if (['unpaid', 'pending', 'issued', 'open', 'draft', 'awaitingpayment'].includes(normalized)) {
    return 'renewal.statusUnpaid';
  }
  if (['partiallypaid', 'partial', 'partialpaid'].includes(normalized)) {
    return 'renewal.statusPartial';
  }
  if (['paid', 'completed', 'complete', 'settled'].includes(normalized)) {
    return 'renewal.statusPaid';
  }
  if (normalized === 'overdue') return 'renewal.statusOverdue';
  if (['cancelled', 'canceled', 'void', 'voided'].includes(normalized)) {
    return 'renewal.statusCancelled';
  }
  if (normalized === 'refunded') return 'renewal.statusRefunded';
  return null;
}
