import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';
import type { RenewalItem } from './renewals';

export type { RenewalBucket, RenewalItem, RenewalSourceType } from './renewals';

export const getInvoices = () =>
  apiRequest<unknown>(ecPath('invoices'), { params: { maxResultCount: 50 } });
export const getDebts = () => apiRequest<unknown>(ecPath('debts'));

/** POST payments/vietqr {invoiceId} → VietQrResultDto {qrPayload, accountNo, accountName, amount, transferContent}. */
export const createVietQr = (invoiceId: string, amount?: number) =>
  apiRequest<AnyRecord>(ecPath('payments/vietqr'), {
    method: 'POST',
    body: { invoiceId, amount },
  });

/**
 * GET renewals/my → { items: RenewalItem[] } nhắc tái đăng ký/gia hạn
 * của học viên hiện tại (và các con liên kết nếu là phụ huynh).
 * UI tự ẩn khi rỗng/lỗi (kể cả 404 khi backend chưa triển khai).
 */
export const renewalsMy = () =>
  apiRequest<{ items?: RenewalItem[] }>(ecPath('renewals/my'));
export const getMyRenewals = renewalsMy;

export const getMemberships = () =>
  apiRequest<unknown>(ecPath('memberships'), { params: { maxResultCount: 50 } });
export const getTuitionPackages = () =>
  apiRequest<unknown>(ecPath('tuition-packages'), { params: { maxResultCount: 50 } });

/** POST memberships/purchase {planName, type, price, durationDays, method} → hóa đơn + VietQR. */
export const purchaseMembership = (input: {
  planName: string;
  type: string;
  price: number;
  durationDays: number;
}) =>
  apiRequest<AnyRecord>(ecPath('memberships/purchase'), {
    method: 'POST',
    body: { ...input, method: 'VietQR' },
  });
