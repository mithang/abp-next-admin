/* eslint-disable @typescript-eslint/no-explicit-any */
/** DTO English Center — khớp CONTRACT /api/english-center (camelCase, ABP paged). */
export type EcRecord = Record<string, any> & { id?: string };
export interface EcPaged<T = EcRecord> { totalCount: number; items: T[] }
export type EcLabel = string | { vi: string; en: string };
export interface EcColumn { key: string; label: EcLabel; width?: number; money?: boolean; date?: boolean; tag?: boolean }
export interface EcField {
  key: string; label: EcLabel;
  type?: 'text' | 'textarea' | 'number' | 'money' | 'select' | 'switch' | 'date' | 'datetime' | 'json' | 'password';
  options?: { label: EcLabel; value: string | number | boolean }[];
  required?: boolean; placeholder?: string; span?: number;
}
export const QUESTION_TYPES = [
  'WordMeaningMatch','VocabularyChoice','MeaningChoice','DialogueCompletion',
  'Comprehension','GrammarTense','SentenceBuilder','Listening',
  'SituationResponse','InteractiveStory',
] as const;
export const LEAD_STAGES = ['New','Contacted','Appointment','Tested','Trial','Enrolled','Lost'] as const;
export const ATTENDANCE_STATUSES = ['Present','Absent','Late','Excused'] as const;

/** Tái đăng ký / Gia hạn (B1) — khớp contract renewals/*. */
export type EcRenewalBucket = 'overdue' | 'd7' | 'd14' | 'd30';
export type EcRenewalSourceType = 'class' | 'membership';
export interface EcRenewalCandidate {
  id: string; sourceType: EcRenewalSourceType;
  studentId?: string; studentName?: string; studentCode?: string;
  guardianName?: string; guardianPhone?: string; branchId?: string;
  classId?: string; className?: string; courseName?: string;
  teacherId?: string; teacherName?: string;
  membershipId?: string; planName?: string;
  endDate?: string; daysRemaining?: number; remainingSessions?: number;
  bucket?: EcRenewalBucket; suggestedAmount?: number;
  hasRenewalInvoice?: boolean; renewalInvoiceId?: string;
  renewalInvoiceCode?: string; renewalInvoiceStatus?: string;
  lastReminderAt?: string;
}
export interface EcRenewalReportRow { key?: string; name?: string; total?: number; renewed?: number; rate?: number }
export interface EcRenewalReport {
  totalCandidates?: number; overdue?: number; due7?: number; due14?: number; due30?: number;
  withInvoice?: number; renewed?: number; renewalRate?: number;
  byClass?: EcRenewalReportRow[]; byTeacher?: EcRenewalReportRow[]; byConsultant?: EcRenewalReportRow[];
}

/** Đối soát VietQR (B3) — khớp contract reconciliation/*. */
export type EcReconciliationStatus = 'matched' | 'partial' | 'unmatched' | 'ignored';
export interface EcBankTransaction {
  id: string; transactionRef: string; amount: number;
  transferContent?: string; transactionDate?: string; senderName?: string;
  status: EcReconciliationStatus; matchReason?: string;
  invoiceId?: string; invoiceCode?: string; studentName?: string; createdAt?: string;
}
export interface EcReconciliationSummary {
  unmatchedCount?: number; unmatchedAmount?: number;
  matchedCount?: number; matchedAmount?: number;
  partialCount?: number; ignoredCount?: number;
}
export interface EcReconciliationList { items: EcBankTransaction[]; summary?: EcReconciliationSummary }
export interface EcReconciliationImportRow {
  transactionRef: string; amount: number; transferContent: string;
  transactionDate?: string; senderName?: string; senderAccount?: string;
}
export interface EcReconciliationImportResult {
  total?: number; imported?: number; duplicates?: number;
  matched?: number; partial?: number; unmatched?: number;
  items?: EcBankTransaction[];
}
export interface EcOpenInvoice {
  id: string; code?: string; studentName?: string;
  amount?: number; paidAmount?: number; remaining?: number;
  dueDate?: string; status?: string;
}

/** Hoàn phí / Bảo lưu / Chuyển lớp (B4) — khớp contract student-requests/*. */
export type EcStudentRequestType = 'Refund' | 'Reserve' | 'Transfer';
export type EcStudentRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
export interface EcStudentRequest {
  id: string; studentId?: string; studentName?: string;
  type: EcStudentRequestType; status: EcStudentRequestStatus;
  reason?: string;
  fromClassId?: string; fromClassName?: string;
  toClassId?: string; toClassName?: string;
  invoiceId?: string; invoiceCode?: string;
  requestedAmount?: number; approvedAmount?: number;
  effectiveDate?: string; resumeDate?: string;
  reviewedByUserId?: string; reviewNote?: string; reviewedAt?: string;
  executedAt?: string; executionNote?: string; creationTime?: string;
}
export interface EcStudentRequestCreate {
  studentId: string; type: EcStudentRequestType; reason?: string;
  fromClassId?: string; toClassId?: string; invoiceId?: string;
  requestedAmount?: number; effectiveDate?: string; resumeDate?: string;
}
/** Biên lai in/PDF (B4) — khớp contract receipts/{id}/document. */
export interface EcReceiptDocument {
  receiptId?: string; receiptCode?: string; issuedAt?: string;
  amount?: number; amountInWords?: string;
  studentName?: string; parentName?: string;
  invoiceCode?: string; paymentCode?: string;
  method?: string; transactionRef?: string;
  centerName?: string; branchName?: string; note?: string;
}
