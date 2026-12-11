import { asArray, asRecord, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * Biên lai + yêu cầu của tôi (B4) — parse phòng thủ theo contract backend:
 * - GET receipts (danh sách sẵn có) + GET receipts/{id}/document
 * - GET/POST student-requests/my (Refund | Reserve | Transfer)
 * Field thiếu/null không làm vỡ UI; bản ghi rỗng hoàn toàn bị bỏ qua.
 */

export interface ReceiptSummary {
  id: string;
  code: string;
  amount: number | null;
  issuedAt: string;
  method: string;
  invoiceCode: string;
}

export interface ReceiptDocument extends ReceiptSummary {
  amountInWords: string;
  studentName: string;
  parentName: string;
  paymentCode: string;
  transactionRef: string;
  centerName: string;
  branchName: string;
  note: string;
}

export type StudentRequestType = 'Refund' | 'Reserve' | 'Transfer';
export type StudentRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface StudentRequest {
  id: string;
  type: StudentRequestType | string;
  status: StudentRequestStatus | string;
  reason: string;
  fromClassName: string;
  toClassName: string;
  invoiceCode: string;
  requestedAmount: number | null;
  approvedAmount: number | null;
  effectiveDate: string;
  resumeDate: string;
  reviewNote: string;
  executedAt: string;
  executionNote: string;
  creationTime: string;
}

export interface ClassOption {
  id: string;
  name: string;
}

function numOrNull(record: AnyRecord, keys: string[]): number | null {
  const value = pickNum(record, keys, Number.NaN);
  return Number.isFinite(value) ? value : null;
}

function str(record: AnyRecord, ...keys: string[]): string {
  return pickStr(record, keys);
}

export function parseReceiptSummary(record: AnyRecord): ReceiptSummary | null {
  const summary: ReceiptSummary = {
    id: str(record, 'receiptId', 'id', 'guid') ?? '',
    code: str(record, 'receiptCode', 'code', 'receiptNumber') ?? '',
    amount: numOrNull(record, ['amount', 'totalAmount', 'paidAmount']),
    issuedAt: str(record, 'issuedAt', 'paymentDate', 'paidAt', 'creationTime', 'createdAt') ?? '',
    method: str(record, 'method', 'paymentMethod') ?? '',
    invoiceCode: str(record, 'invoiceCode', 'invoiceNumber') ?? '',
  };
  if (!summary.id && !summary.code && summary.amount == null) return null;
  return summary;
}

export function parseReceipts(data: unknown): ReceiptSummary[] {
  return asArray(data, 'items', 'receipts', 'requests')
    .map(parseReceiptSummary)
    .filter((item): item is ReceiptSummary => item !== null)
    .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));
}

/** Chi tiết biên lai; thiếu field thì lấy tạm từ dòng danh sách (fallback). */
export function parseReceiptDocument(
  data: unknown,
  fallback?: ReceiptSummary | null,
): ReceiptDocument {
  const record = asRecord(data);
  const base = parseReceiptSummary(record);
  return {
    id: base?.id || fallback?.id || '',
    code: base?.code || fallback?.code || '',
    amount: base?.amount ?? fallback?.amount ?? null,
    issuedAt: base?.issuedAt || fallback?.issuedAt || '',
    method: base?.method || fallback?.method || '',
    invoiceCode: base?.invoiceCode || fallback?.invoiceCode || '',
    amountInWords: str(record, 'amountInWords', 'amountText') ?? '',
    studentName: str(record, 'studentName') ?? '',
    parentName: str(record, 'parentName', 'payerName') ?? '',
    paymentCode: str(record, 'paymentCode') ?? '',
    transactionRef: str(record, 'transactionRef', 'transactionCode', 'reference') ?? '',
    centerName: str(record, 'centerName', 'centreName') ?? '',
    branchName: str(record, 'branchName') ?? '',
    note: str(record, 'note', 'description') ?? '',
  };
}

const REQUEST_TYPES: StudentRequestType[] = ['Refund', 'Reserve', 'Transfer'];
const REQUEST_STATUSES: StudentRequestStatus[] = ['Pending', 'Approved', 'Rejected', 'Cancelled'];

/** Chuẩn hóa enum backend (kể cả biến thể chữ thường) về đúng contract. */
export function normalizeRequestType(value: string | undefined): StudentRequestType | string {
  const match = REQUEST_TYPES.find((type) => type.toLowerCase() === (value ?? '').toLowerCase());
  return match ?? (value ?? '');
}

export function normalizeRequestStatus(value: string | undefined): StudentRequestStatus | string {
  const match = REQUEST_STATUSES.find(
    (status) => status.toLowerCase() === (value ?? '').toLowerCase(),
  );
  return match ?? (value ?? '');
}

export function parseStudentRequest(record: AnyRecord): StudentRequest | null {
  const item: StudentRequest = {
    id: str(record, 'id', 'guid') ?? '',
    type: normalizeRequestType(str(record, 'type', 'requestType')),
    status: normalizeRequestStatus(str(record, 'status', 'state')),
    reason: str(record, 'reason') ?? '',
    fromClassName: str(record, 'fromClassName') ?? '',
    toClassName: str(record, 'toClassName') ?? '',
    invoiceCode: str(record, 'invoiceCode', 'invoiceNumber') ?? '',
    requestedAmount: numOrNull(record, ['requestedAmount']),
    approvedAmount: numOrNull(record, ['approvedAmount']),
    effectiveDate: str(record, 'effectiveDate') ?? '',
    resumeDate: str(record, 'resumeDate') ?? '',
    reviewNote: str(record, 'reviewNote') ?? '',
    executedAt: str(record, 'executedAt') ?? '',
    executionNote: str(record, 'executionNote') ?? '',
    creationTime: str(record, 'creationTime', 'createdAt') ?? '',
  };
  if (!item.id && !item.type && !item.reason) return null;
  return item;
}

export function parseStudentRequests(data: unknown): StudentRequest[] {
  return asArray(data, 'items', 'receipts', 'requests')
    .map(parseStudentRequest)
    .filter((item): item is StudentRequest => item !== null)
    .sort((a, b) => (b.creationTime || '').localeCompare(a.creationTime || ''));
}

/**
 * Backend có thể không mở /my cho cổng học viên (identity chưa chắc chắn)
 * → 403/404: UI ẩn form, hiện thông điệp liên hệ trung tâm, không vỡ trang.
 */
export function isPortalUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = (error as { status?: unknown }).status;
  if (status === 403 || status === 404) return true;
  const kind = (error as { kind?: unknown }).kind;
  return kind === 'forbidden' || kind === 'notFound';
}

/** Lớp của học viên suy từ lịch tuần (schedule/week) — không có endpoint lớp riêng. */
export function extractClassOptions(data: unknown): ClassOption[] {
  const byId = new Map<string, ClassOption>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    const record = asRecord(value);
    const id = str(record, 'classId');
    const name = str(record, 'className');
    if (id && name && !byId.has(id)) byId.set(id, { id, name });
    Object.values(record).forEach((child) => {
      if (child && typeof child === 'object') visit(child);
    });
  };
  visit(data);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

/** Lớp đích chuyển lớp từ GET classes (ClassDto id/name/code/status) — chỉ lớp Active. */
export function parseClassList(data: unknown): ClassOption[] {
  const byId = new Map<string, ClassOption>();
  for (const record of asArray(data, 'items', 'classes')) {
    const id = str(record, 'id', 'guid') ?? '';
    const name = str(record, 'name', 'className') || str(record, 'code') || '';
    const status = (str(record, 'status') ?? '').toLowerCase();
    if (!id || !name || (status && status !== 'active')) continue;
    if (!byId.has(id)) byId.set(id, { id, name });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export interface StudentRequestFormInput {
  type: StudentRequestType;
  reason: string;
  fromClassId: string;
  toClassId: string;
  invoiceId: string;
  /** Chuỗi người dùng nhập, có thể có dấu chấm phân cách nghìn. */
  requestedAmount: string;
  effectiveDate: string;
  resumeDate: string;
}

export type StudentRequestValidationError =
  | 'reason'
  | 'invoice'
  | 'amount'
  | 'amountExceeds'
  | 'dates'
  | 'resumeAfter'
  | 'fromClass'
  | 'transferClass'
  | 'sameClass';

/** "4.500.000" / "4500000" → 4500000; rỗng → null; không phải số → NaN. */
export function parseAmountInput(value: string): number | null {
  const cleaned = value.replace(/[.\s,]/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateStudentRequest(
  input: StudentRequestFormInput,
  options: { hasClassOptions: boolean; invoicePaidAmount?: number | null },
): StudentRequestValidationError[] {
  const errors: StudentRequestValidationError[] = [];
  if (input.reason.trim().length < 5) errors.push('reason');
  // Khớp StudentRequestRules backend: hoàn phí bắt buộc hóa đơn đã thu +
  // số tiền > 0 và không vượt số đã thu của hóa đơn.
  if (input.type === 'Refund') {
    if (!input.invoiceId) errors.push('invoice');
    const amount = parseAmountInput(input.requestedAmount);
    if (amount == null || Number.isNaN(amount) || amount <= 0) errors.push('amount');
    else if (options.invoicePaidAmount != null && amount > options.invoicePaidAmount)
      errors.push('amountExceeds');
  }
  const dates = [input.effectiveDate, input.resumeDate].filter(Boolean);
  if (dates.some((date) => !isValidDateInput(date))) errors.push('dates');
  if (
    input.type === 'Reserve' &&
    input.effectiveDate &&
    input.resumeDate &&
    isValidDateInput(input.effectiveDate) &&
    isValidDateInput(input.resumeDate) &&
    input.resumeDate <= input.effectiveDate
  ) {
    errors.push('resumeAfter');
  }
  // Backend bắt buộc cả lớp hiện tại (đang Active) lẫn lớp đích khi chuyển lớp;
  // thiếu danh sách lớp thì chặn gửi thay vì để backend trả lỗi chung chung.
  if (input.type === 'Transfer') {
    if (!input.fromClassId) errors.push('fromClass');
    if (!input.toClassId) errors.push('transferClass');
    else if (input.fromClassId && input.fromClassId === input.toClassId) errors.push('sameClass');
  }
  void options.hasClassOptions;
  return errors;
}

/** Payload POST student-requests/my — chỉ gửi field có giá trị theo loại yêu cầu. */
export function buildStudentRequestPayload(input: StudentRequestFormInput): AnyRecord {
  const payload: AnyRecord = { type: input.type, reason: input.reason.trim() };
  if (input.type === 'Refund') {
    if (input.invoiceId) payload['invoiceId'] = input.invoiceId;
    const amount = parseAmountInput(input.requestedAmount);
    if (amount != null && !Number.isNaN(amount)) payload['requestedAmount'] = amount;
  }
  if (input.type === 'Reserve' || input.type === 'Transfer') {
    if (input.fromClassId) payload['fromClassId'] = input.fromClassId;
  }
  if (input.type === 'Transfer' && input.toClassId) payload['toClassId'] = input.toClassId;
  if (input.effectiveDate) payload['effectiveDate'] = input.effectiveDate;
  if (input.type === 'Reserve' && input.resumeDate) payload['resumeDate'] = input.resumeDate;
  return payload;
}

/** Key i18n cho phương thức thanh toán; lạ → null để hiện nguyên văn backend. */
export function paymentMethodKey(method: string): string | null {
  const normalized = method.toLowerCase().replace(/[^a-z]/g, '');
  if (!normalized) return null;
  if (normalized.includes('vietqr') || normalized === 'qr') return 'methodVietQr';
  if (normalized.includes('cash')) return 'methodCash';
  if (normalized.includes('bank') || normalized.includes('transfer')) return 'methodBankTransfer';
  if (normalized.includes('card')) return 'methodCard';
  if (normalized.includes('momo')) return 'methodMomo';
  if (normalized.includes('vnpay')) return 'methodVnpay';
  return null;
}

/** Nội dung text biên lai để chia sẻ/sao chép (Share API sẵn có của RN). */
export function buildReceiptShareText(
  doc: ReceiptDocument,
  labels: {
    title: string;
    code: string;
    issuedAt: string;
    student: string;
    parent: string;
    invoice: string;
    paymentCode: string;
    amount: string;
    amountInWords: string;
    method: string;
    transactionRef: string;
    center: string;
    branch: string;
    note: string;
  },
  formatted: { amount: string; issuedAt: string; method: string },
): string {
  const rows: [string, string][] = [
    [labels.code, doc.code],
    [labels.issuedAt, formatted.issuedAt],
    [labels.student, doc.studentName],
    [labels.parent, doc.parentName],
    [labels.invoice, doc.invoiceCode],
    [labels.paymentCode, doc.paymentCode],
    [labels.amount, doc.amount != null ? formatted.amount : ''],
    [labels.amountInWords, doc.amountInWords],
    [labels.method, formatted.method],
    [labels.transactionRef, doc.transactionRef],
    [labels.center, doc.centerName],
    [labels.branch, doc.branchName],
    [labels.note, doc.note],
  ];
  return [labels.title, ...rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`)].join('\n');
}
