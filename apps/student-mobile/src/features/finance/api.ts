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

/** GET receipts → danh sách biên lai thu học phí của học viên. */
export const getReceipts = () =>
  apiRequest<unknown>(ecPath('receipts'), { params: { maxResultCount: 50 } });

/** GET receipts/{id}/document → chi tiết biên lai (số tiền bằng chữ, mã giao dịch...). */
export const getReceiptDocument = (id: string) =>
  apiRequest<unknown>(ecPath(`receipts/${encodeURIComponent(id)}/document`));

/**
 * GET/POST student-requests/my → yêu cầu hoàn phí/bảo lưu/chuyển lớp của
 * chính học viên. Backend có thể chưa mở /my cho cổng học viên (403/404) —
 * UI ẩn form và hiện thông điệp liên hệ trung tâm.
 */
export const getMyStudentRequests = () =>
  apiRequest<unknown>(ecPath('student-requests/my'), { params: { maxResultCount: 50 } });
export const createMyStudentRequest = (body: AnyRecord) =>
  apiRequest<unknown>(ecPath('student-requests/my'), { method: 'POST', body });

/** POST student-requests/{id}/cancel → hủy yêu cầu đang chờ duyệt của chính mình. */
export const cancelMyStudentRequest = (id: string) =>
  apiRequest<unknown>(ecPath(`student-requests/${encodeURIComponent(id)}/cancel`), {
    method: 'POST',
  });

/** GET classes → lớp đích khi chuyển lớp (học viên có quyền Classes). */
export const getClasses = () =>
  apiRequest<unknown>(ecPath('classes'), { params: { maxResultCount: 200 } });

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
