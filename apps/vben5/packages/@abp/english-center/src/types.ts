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
export const LEAD_STAGE_LABELS: Record<string, EcLabel> = {
  New: { vi: 'Mới', en: 'New' }, Contacted: { vi: 'Đã liên hệ', en: 'Contacted' },
  Appointment: { vi: 'Đã hẹn', en: 'Appointment booked' }, Tested: { vi: 'Đã test', en: 'Tested' },
  Trial: { vi: 'Học thử', en: 'Trial class' }, Enrolled: { vi: 'Đã nhập học', en: 'Enrolled' },
  Lost: { vi: 'Đã mất', en: 'Lost' },
};
/** Nguồn lead chuẩn (B5 CRM) — legacy "Giới thiệu" = Referral. */
export const LEAD_SOURCES = ['Facebook','Zalo','Website','Referral','WalkIn','Hotline','Google','TikTok','Other'] as const;
export type EcLeadSource = typeof LEAD_SOURCES[number];
export const LEAD_SOURCE_LABELS: Record<string, EcLabel> = {
  Facebook: { vi: 'Facebook', en: 'Facebook' }, Zalo: { vi: 'Zalo', en: 'Zalo' },
  Website: { vi: 'Website', en: 'Website' }, Referral: { vi: 'Giới thiệu', en: 'Referral' },
  WalkIn: { vi: 'Đến trực tiếp', en: 'Walk-in' }, Hotline: { vi: 'Hotline', en: 'Hotline' },
  Google: { vi: 'Google', en: 'Google' }, TikTok: { vi: 'TikTok', en: 'TikTok' },
  Other: { vi: 'Khác', en: 'Other' },
};
export function normalizeLeadSource(v?: string | null): string {
  if (!v) return 'Other';
  if (v === 'Giới thiệu') return 'Referral';
  if (v === 'Đến trực tiếp' || v === 'Walk-in') return 'WalkIn';
  if (v === 'Khác') return 'Other';
  return (LEAD_SOURCES as readonly string[]).includes(v) ? v : v;
}
export type EcLeadSlaStatus = 'Met' | 'Breached' | 'DueSoon' | 'Pending' | 'NotApplicable';
export interface EcLead extends EcRecord {
  id: string; fullName?: string; phone?: string; normalizedPhone?: string;
  email?: string; source?: string; stage?: string;
  branchId?: string; branchName?: string; courseId?: string;
  assignedToUserId?: string; assignedToUserName?: string;
  note?: string; lostReason?: string; expectedStartDate?: string;
  firstContactedAt?: string; lastContactedAt?: string;
  nextFollowUpAt?: string; followUpNote?: string;
  contactAttempts?: number; slaDueAt?: string; slaStatus?: EcLeadSlaStatus;
  creationTime?: string; createdAt?: string;
}
export interface EcLeadLogContact {
  channel?: string; note?: string;
  nextFollowUpAt?: string; clearNextFollowUp?: boolean;
}
export type EcLeadFollowUpFilter = 'overdue' | 'today' | 'upcoming' | 'all';
export interface EcLeadConversionRow {
  key?: string; label?: string; total?: number; enrolled?: number; lost?: number;
  conversionRate?: number; avgFirstResponseMinutes?: number; slaBreached?: number;
}
export interface EcLeadConversionReport {
  bySource?: EcLeadConversionRow[]; byAssignee?: EcLeadConversionRow[];
}
export interface EcLeadDuplicateCheck {
  isDuplicate?: boolean; normalizedPhone?: string;
  existingLeadId?: string; existingLeadName?: string; existingStage?: string;
}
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
/** Báo cáo phụ huynh tuần/tháng (B7) — khớp contract parent/reports/periodic. */
export type EcParentReportPeriod = 'week' | 'month';
export interface EcParentReportStudent {
  id: string; fullName?: string; code?: string; studentCode?: string;
  className?: string; courseName?: string; branchName?: string;
  parentName?: string; guardianName?: string; parentPhone?: string; guardianPhone?: string;
  [key: string]: any;
}
export interface EcParentReportAttendance {
  present?: number; late?: number; online?: number;
  absentExcused?: number; absentUnexcused?: number; total?: number; rate?: number;
}
export interface EcParentReportHomework {
  submitted?: number; total?: number; rate?: number; averageScore?: number;
}
export interface EcParentReportLearning {
  attemptsCompleted?: number; questionsAnswered?: number; correctCount?: number;
  correctRate?: number; xpEarned?: number; starsEarned?: number;
}
export interface EcParentReportTeacherComment { date?: string; source?: string; text?: string }
export interface EcParentPeriodicReport {
  period?: EcParentReportPeriod | string; periodStart?: string; periodEnd?: string;
  generatedAt?: string; student: EcParentReportStudent;
  attendance?: EcParentReportAttendance; homework?: EcParentReportHomework;
  learning?: EcParentReportLearning;
  mastery?: any[]; strengths?: any[]; weaknesses?: any[];
  teacherComments?: EcParentReportTeacherComment[];
  outstandingAmount?: number; remainingSessions?: number;
  upcomingSessions?: any[];
  highlightsVi?: string[]; concernsVi?: string[]; recommendationsVi?: string[];
  summaryVi?: string; summaryEn?: string; shareTextVi?: string;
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

/** Nguy cơ bỏ học + việc chăm sóc (B8) — khớp contract reports/at-risk/*. */
export type EcAtRiskLevel = 'low' | 'medium' | 'high' | 'critical';
export interface EcAtRiskReason { code: string; labelVi?: string; labelEn?: string; points?: number }
export interface EcAtRiskStudent {
  studentId: string; studentCode?: string; fullName?: string; branchId?: string;
  classNames?: string[]; score?: number; level?: EcAtRiskLevel | string;
  reasons?: EcAtRiskReason[];
  absent30?: number; attendanceRate30?: number; homeworkMissing?: number;
  masteryAvg?: number; outstandingAmount?: number; overdueAmount?: number;
  remainingSessions?: number; lastLearningAt?: string;
  openTaskCount?: number; latestOpenTaskId?: string;
}
export type EcAtRiskTaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent';
export type EcAtRiskTaskStatus = 'Open' | 'InProgress' | 'Done' | 'Cancelled';
export interface EcAtRiskTask {
  id: string; studentId?: string; studentName?: string; studentCode?: string;
  title?: string; reasonCodes?: string[]; riskScore?: number;
  riskLevel?: EcAtRiskLevel | string; priority?: EcAtRiskTaskPriority | string;
  status?: EcAtRiskTaskStatus | string;
  assigneeUserId?: string; assigneeName?: string; dueAt?: string;
  note?: string; outcome?: string; completedAt?: string; creationTime?: string;
  alreadyExisted?: boolean;
}
export interface EcAtRiskTaskCreate {
  studentId: string; title?: string; assigneeUserId?: string; assigneeName?: string;
  dueAt?: string; priority?: EcAtRiskTaskPriority; note?: string;
}
export interface EcAtRiskTaskUpdate {
  status?: EcAtRiskTaskStatus; assigneeUserId?: string; assigneeName?: string;
  dueAt?: string; priority?: EcAtRiskTaskPriority; note?: string; outcome?: string;
}
export interface EcAtRiskGenerateResult {
  createdCount?: number; skippedCount?: number; items?: EcAtRiskTask[];
}

/** Xin nghỉ duyệt + học bù tự chọn slot (B9) — contract parent/leave-requests, makeup/*. */
export type EcLeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
export interface EcLeaveRequest {
  id: string; studentId?: string; studentName?: string;
  sessionId?: string; sessionDate?: string; sessionTopic?: string; className?: string;
  fromDate?: string; toDate?: string; reason?: string;
  status: EcLeaveRequestStatus | string; reviewNote?: string; creationTime?: string;
}
export interface EcLeaveReview { status: 'Approved' | 'Rejected'; reviewNote?: string }
export type EcMakeupCreditStatus = 'Available' | 'Booked' | 'Used' | 'Expired';
export interface EcMakeupCredit {
  id: string; studentId?: string; studentName?: string;
  sourceSessionDate?: string; sourceClassName?: string; reason?: string;
  status: EcMakeupCreditStatus | string; expiresAt?: string;
  usedSessionDate?: string; usedSessionStartMinutes?: number; usedSessionEndMinutes?: number;
  usedClassName?: string;
}
export interface EcMakeupSlot {
  sessionId: string; classId?: string; className?: string; courseName?: string;
  date?: string; startMinutes?: number; endMinutes?: number;
  teacherName?: string; roomName?: string; topic?: string;
  remainingSeats?: number; maxStudents?: number;
}

/** Chứng chỉ hoàn thành khóa + bảng điểm (B10) — contract certificates/*. */
export type EcCertificateStatus = 'Issued' | 'Revoked';
export type EcCertificateGrade = 'Excellent' | 'Good' | 'Fair' | 'Pass';
export interface EcCertificate {
  id: string; studentId?: string; studentName?: string; studentCode?: string;
  classId?: string; className?: string; courseId?: string; courseName?: string;
  certificateNo?: string; verificationCode?: string;
  status: EcCertificateStatus | string; issuedAt?: string;
  finalScore?: number; grade?: EcCertificateGrade | string; cefrLevel?: string;
  attendancePercent?: number; homeworkPercent?: number;
  examPercent?: number; masteryPercent?: number;
  revokeReason?: string; note?: string; alreadyExisted?: boolean;
}
export interface EcCertificateCandidate {
  studentId: string; studentName?: string; studentCode?: string;
  classId?: string; className?: string; courseId?: string; courseName?: string;
  attendancePercent?: number; homeworkPercent?: number;
  examPercent?: number; masteryPercent?: number;
  finalScore?: number; grade?: EcCertificateGrade | string;
  eligible?: boolean; reasonsVi?: string[]; reasonsEn?: string[];
  existingCertificateId?: string; existingCertificateNo?: string;
}
export interface EcCertificateIssue {
  studentId: string; classId: string; force?: boolean; note?: string;
}
export interface EcCertificateVerify {
  valid?: boolean; status?: EcCertificateStatus | string;
  studentName?: string; courseName?: string; className?: string;
  cefrLevel?: string; grade?: EcCertificateGrade | string;
  finalScore?: number; issuedAt?: string; certificateNo?: string;
}

/** Truyện & nghe tương tác (B12) — khớp contract stories/*. */
export const STORY_STAGES = [1, 2, 3, 4] as const;
export const STORY_STAGE_LABELS: Record<number, EcLabel> = {
  1: { vi: 'Nhập môn', en: 'Intro' }, 2: { vi: 'Sơ cấp', en: 'Beginner' },
  3: { vi: 'Nâng cao', en: 'Intermediate' }, 4: { vi: 'Cao cấp', en: 'Advanced' },
};
export interface EcStory {
  id: string; titleVi?: string; titleEn?: string;
  stage?: number; level?: string;
  summaryVi?: string; summaryEn?: string; coverIcon?: string;
  estimatedMinutes?: number; xpReward?: number; spiritStoneReward?: number;
  isPublished?: boolean; isDailyToday?: boolean; sortOrder?: number;
  bubbleCount?: number; questionCount?: number;
  myBestScore?: number | null; myCompleted?: boolean; completionCount?: number;
}
export interface EcStoryBubble {
  role: string; textEn: string; textVi?: string;
  ttsText?: string; voicePitch?: number; voiceRate?: number;
}
export interface EcStoryVocabulary {
  word: string; phonetic?: string; meaningVi?: string; exampleEn?: string;
}
export interface EcStoryQuestion {
  questionVi?: string; questionEn?: string;
  options: string[]; correctIndex: number;
}
export interface EcStoryAdmin extends EcStory {
  script?: EcStoryBubble[]; vocabulary?: EcStoryVocabulary[];
  questions?: EcStoryQuestion[];
}
export interface EcStorySave {
  titleVi: string; titleEn?: string; stage: number; level?: string;
  summaryVi?: string; summaryEn?: string; coverIcon?: string;
  estimatedMinutes?: number; xpReward?: number; spiritStoneReward?: number;
  sortOrder?: number; isPublished?: boolean;
  script: EcStoryBubble[]; vocabulary: EcStoryVocabulary[];
  questions: EcStoryQuestion[];
}

/** League tuần (B13) — khớp contract league/admin/standings & league/me.
 *  Mọi field đều optional: backend có thể trả thiếu một phần, UI tự phòng thủ. */
export interface EcLeagueEntry {
  rank?: number; userId?: string; displayName?: string;
  weeklyXp?: number; tier?: string | number; tierNameVi?: string;
  [key: string]: any;
}
export interface EcLeagueStandings {
  weekStartDate?: string; weekEndDate?: string;
  totalParticipants?: number; entries?: EcLeagueEntry[];
  [key: string]: any;
}

/** Giới thiệu bạn bè (B14) — khớp contract referral/*.
 *  Status: Pending (chờ xác nhận) | Rewarded (đã đăng ký & đã thưởng) | Rejected.
 *  SĐT người được giới thiệu chỉ hiển thị dạng đã mask (referredPhoneMasked). */
export type EcReferralStatus = 'Pending' | 'Rewarded' | 'Rejected';
export interface EcReferral {
  id: string; code?: string;
  referrerName?: string; referredName?: string; referredPhoneMasked?: string;
  status: EcReferralStatus | string;
  rewardSpiritStones?: number;
  creationTime?: string; convertedTime?: string | null;
  leadId?: string | null;
  [key: string]: any;
}
export interface EcReferralTopReferrer {
  referrerName?: string; convertedCount?: number; totalRewardSpiritStones?: number;
  [key: string]: any;
}
export interface EcReferralStats {
  total?: number; pending?: number; converted?: number;
  rewarded?: number; rejected?: number; totalRewardSpiritStones?: number;
  topReferrers?: EcReferralTopReferrer[];
  [key: string]: any;
}
export interface EcReferralConvertResult {
  id?: string; status?: EcReferralStatus | string;
  rewardSpiritStones?: number; alreadyRewarded?: boolean;
  [key: string]: any;
}
export interface EcReferralRejectResult {
  id?: string; status?: EcReferralStatus | string;
  [key: string]: any;
}

/** Nội dung & duyệt câu hỏi (B16) — khớp contract questions/content-overview,
 *  questions/review-queue, questions/{id}/submit-review|approve|reject,
 *  questions/bulk-approve, questions/import (multipart .xlsx/.csv).
 *  Mọi field optional ngoài id: backend có thể trả thiếu một phần, UI phòng thủ. */
export type EcQuestionReviewStatus = 'Draft' | 'PendingReview' | 'Approved' | 'Rejected';
export interface EcQuestion {
  id: string;
  chapterId?: string; chapterCode?: string; chapterName?: string;
  unitId?: string; unitName?: string; courseId?: string;
  type?: string; skill?: string; cefrLevel?: string; level?: string;
  content?: string; promptVi?: string; promptEn?: string;
  passage?: string; readingText?: string; audioText?: string;
  audioUrl?: string; imageUrl?: string;
  options?: any; optionsJson?: string;
  correctAnswer?: string; correctOption?: string;
  explanation?: string; explanationVi?: string; explanationEn?: string;
  difficulty?: number; score?: number; isActive?: boolean;
  reviewStatus?: EcQuestionReviewStatus | string;
  reviewNote?: string; reviewedAt?: string; reviewedByUserName?: string;
  creationTime?: string;
  [key: string]: any;
}
export interface EcContentChapter {
  chapterId: string; code?: string; nameVi?: string; nameEn?: string;
  questionCount?: number; approvedCount?: number;
  [key: string]: any;
}
export interface EcContentUnit {
  unitId: string; code?: string; nameVi?: string; nameEn?: string;
  questionCount?: number; approvedCount?: number;
  chapters?: EcContentChapter[];
  [key: string]: any;
}
export interface EcContentStage {
  stageId: string; code?: string; nameVi?: string; nameEn?: string;
  cefrLevel?: string; questionCount?: number; approvedCount?: number;
  units?: EcContentUnit[];
  [key: string]: any;
}
export interface EcContentOverview {
  totalQuestions?: number;
  byStatus?: {
    draft?: number; pendingReview?: number; approved?: number; rejected?: number;
    [key: string]: any;
  };
  stages?: EcContentStage[];
  [key: string]: any;
}
export interface EcBulkApproveResult {
  approved?: number; skipped?: number;
  [key: string]: any;
}
export interface EcQuestionImportError {
  row?: number; message?: string;
  [key: string]: any;
}
export interface EcQuestionImportResult {
  totalRows?: number; created?: number; skipped?: number;
  errors?: EcQuestionImportError[];
  [key: string]: any;
}

/** Sẵn sàng go-live (B17) — contract GET go-live/status; mọi field optional
 *  để UI phòng thủ khi backend thiếu/đổi tên nhẹ field. */
export type EcGoLiveSeverity = 'ok' | 'warn' | 'blocker';
export interface EcGoLiveCheck {
  key?: string;
  severity?: EcGoLiveSeverity | string;
  titleVi?: string; titleEn?: string;
  detailVi?: string; detailEn?: string;
  messageVi?: string; messageEn?: string;
  hintVi?: string; hintEn?: string; configured?: boolean | null;
  [key: string]: any;
}
export interface EcGoLiveIntegrations {
  vietQr?: boolean; zalo?: boolean; ai?: boolean;
  vnPay?: boolean; moMo?: boolean; push?: boolean;
  [key: string]: any;
}
export interface EcGoLiveStatus {
  environment?: string;
  seedDemoDataEnabled?: boolean;
  demoPasswordIsDefault?: boolean;
  integrations?: EcGoLiveIntegrations;
  checks?: EcGoLiveCheck[];
  ready?: boolean;
  /** Contract backend thực tế (phẳng): overallReady, items, *Configured, checkedAt. */
  isProduction?: boolean; overallReady?: boolean; checkedAt?: string;
  items?: EcGoLiveCheck[];
  vietQrConfigured?: boolean; zaloConfigured?: boolean; aiConfigured?: boolean;
  aiSpeechConfigured?: boolean; vnPayConfigured?: boolean;
  moMoConfigured?: boolean; pushConfigured?: boolean;
  branchCount?: number; studentCount?: number; demoUserCount?: number;
  [key: string]: any;
}
