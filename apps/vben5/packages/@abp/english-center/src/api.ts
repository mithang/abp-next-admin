/* eslint-disable @typescript-eslint/no-explicit-any */
import type { EcAtRiskGenerateResult, EcAtRiskStudent, EcAtRiskTask, EcAtRiskTaskCreate, EcAtRiskTaskUpdate, EcCertificate, EcCertificateCandidate, EcCertificateIssue, EcCertificateVerify, EcLead, EcLeadConversionReport, EcLeadDuplicateCheck, EcLeadFollowUpFilter, EcLeadLogContact, EcLeagueStandings, EcLeaveRequest, EcLeaveReview, EcMakeupCredit, EcMakeupSlot, EcOpenInvoice, EcPaged, EcParentPeriodicReport, EcParentReportPeriod, EcRecord, EcReconciliationImportResult, EcReconciliationImportRow, EcReconciliationList, EcReceiptDocument, EcReferral, EcReferralConvertResult, EcReferralRejectResult, EcReferralStats, EcRenewalCandidate, EcRenewalReport, EcStory, EcStoryAdmin, EcStorySave, EcStudentRequest, EcStudentRequestCreate, EcBulkApproveResult, EcContentOverview, EcQuestion, EcQuestionImportResult, EcGoLiveStatus } from './types';
import { useRequest } from '@abp/request';

export const EC_BASE = '/api/english-center';
export function normalizePaged<T = EcRecord>(res: any): EcPaged<T> {
  if (Array.isArray(res)) return { totalCount: res.length, items: res };
  if (res?.items) return res as EcPaged<T>;
  if (res?.result?.items) return res.result;
  return { totalCount: 0, items: [] };
}
export function ecErrorMessage(e: any, fallback = 'Đã xảy ra lỗi'): string {
  const validation = e?.response?.data?.error?.validationErrors || e?.data?.error?.validationErrors;
  const validationText = Array.isArray(validation)
    ? validation.map((v: any) => v?.message).filter(Boolean).join('; ') : '';
  return e?.response?.data?.error?.message || e?.data?.error?.message || e?.error?.message
    || e?.response?.data?.message || e?.data?.message || validationText || e?.message || fallback;
}
/** Bóc envelope ABP ({ result }) và ném lỗi khi backend trả envelope lỗi
 *  kèm HTTP 200 ({ error: { message } } / { success: false, message }). */
export function unwrapEc<T = any>(res: any): T {
  if (res && typeof res === 'object' && !Array.isArray(res)) {
    if (res.error?.message) throw new Error(res.error.message);
    if (res.success === false) throw new Error(res.message || res.error?.message || 'Đã xảy ra lỗi');
    if ('result' in res) return res.result as T;
  }
  return res as T;
}
export function formatMoney(v: any): string {
  const n = Number(v); if (!Number.isFinite(n)) return v ?? '—';
  return `${n.toLocaleString('vi-VN')} ₫`;
}
export function formatDate(v: any): string {
  if (!v) return '—'; const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString('vi-VN');
}
export function displayValue(v: any): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Có' : 'Không';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? (x.name ?? x.displayName ?? x.title ?? JSON.stringify(x)) : x)).join(', ') || '—';
  if (typeof v === 'object') return v.name ?? v.displayName ?? v.title ?? JSON.stringify(v);
  return String(v);
}

/** API client đúng CONTRACT: mọi route dưới /api/english-center. */
export function useEnglishCenterApi() {
  const { cancel, request } = useRequest();
  const get = <T = any>(path: string, params?: Record<string, any>) =>
    request<T>(`${EC_BASE}/${path}`, { method: 'GET', params });
  const post = <T = any>(path: string, data?: any) =>
    request<T>(`${EC_BASE}/${path}`, { method: 'POST', data });
  const put = <T = any>(path: string, data?: any) =>
    request<T>(`${EC_BASE}/${path}`, { method: 'PUT', data });
  const del = (path: string) => request(`${EC_BASE}/${path}`, { method: 'DELETE' });

  async function list(resource: string, params?: Record<string, any>): Promise<EcPaged> {
    return normalizePaged(await get(resource, { skipCount: 0, maxResultCount: 20, ...params }));
  }
  const crud = (resource: string) => ({
    list: (params?: Record<string, any>) => list(resource, params),
    get: (id: string) => get<EcRecord>(`${resource}/${id}`),
    create: (data: EcRecord) => post<EcRecord>(resource, data),
    update: (id: string, data: EcRecord) => put<EcRecord>(`${resource}/${id}`, data),
    remove: (id: string) => del(`${resource}/${id}`),
  });

  return {
    cancel, get, post, put, del, list, crud,
    dashboardAdmin: () => get('dashboard/admin'),
    funnel: () => get('crm/funnel'),
    moveLeadStage: (id: string, stage: string) =>
      post(`leads/${id}/move-stage`, { stage, status: stage, newStage: stage, pipelineStage: stage }),
    /** CRM nâng cao (B5) — khớp contract leads/*. */
    logLeadContact: async (id: string, data: EcLeadLogContact): Promise<EcLead> => {
      const res: any = await post(`leads/${id}/log-contact`, data);
      return res?.result ?? res ?? {};
    },
    leadFollowUps: async (filter: EcLeadFollowUpFilter = 'all', mineOnly = false): Promise<EcLead[]> => {
      const res: any = await get('leads/follow-ups', { filter, mineOnly });
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    leadConversionReport: async (): Promise<EcLeadConversionReport> => {
      const res: any = await get('leads/conversion-report');
      return res?.result ?? res ?? {};
    },
    checkLeadDuplicate: async (phone: string): Promise<EcLeadDuplicateCheck> => {
      const res: any = await get('leads/check-duplicate', { phone });
      return res?.result ?? res ?? {};
    },
    convertAppointment: (id: string, data: EcRecord = {}) =>
      post(`appointments/${id}/convert-to-student`, data),
    studentOverview: (id: string) => get(`students/${id}/overview`),
    linkParent: (studentId: string, parentId: string, relation?: string) =>
      post(`students/${studentId}/parents`, { parentId, relation, relationship: relation }),
    questionPreview: async (id: string): Promise<EcQuestion> =>
      unwrapEc<EcQuestion>(await get(`questions/${id}/preview`)),
    /** Nội dung & duyệt câu hỏi (B16) — contract questions/content-overview,
     *  review-queue, submit-review/approve/reject, bulk-approve, import. */
    questionContentOverview: async (): Promise<EcContentOverview> =>
      unwrapEc<EcContentOverview>(await get('questions/content-overview')) ?? {},
    questionReviewQueue: async (params?: Record<string, any>): Promise<EcPaged<EcQuestion>> =>
      normalizePaged<EcQuestion>(unwrapEc(await get('questions/review-queue',
        { skipCount: 0, maxResultCount: 20, ...params }))),
    submitQuestionReview: async (id: string): Promise<EcQuestion> =>
      unwrapEc<EcQuestion>(await post(`questions/${id}/submit-review`, {})),
    approveQuestion: async (id: string): Promise<EcQuestion> =>
      unwrapEc<EcQuestion>(await post(`questions/${id}/approve`, {})),
    rejectQuestion: async (id: string, note: string): Promise<EcQuestion> =>
      unwrapEc<EcQuestion>(await post(`questions/${id}/reject`, { note })),
    bulkApproveQuestions: async (ids: string[]): Promise<EcBulkApproveResult> =>
      unwrapEc<EcBulkApproveResult>(await post('questions/bulk-approve', { ids })) ?? {},
    importQuestions: async (file: File): Promise<EcQuestionImportResult> => {
      const form = new FormData();
      form.append('file', file);
      // Content-Type multipart tường minh: tránh axios JSON-stringify FormData
      // khi client mặc định application/json; boundary do trình duyệt/axios tự thêm.
      const res: any = await request(`${EC_BASE}/questions/import`, {
        method: 'POST', data: form,
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return unwrapEc<EcQuestionImportResult>(res) ?? {};
    },
    bulkQuestions: (items: any) =>
      post('questions/bulk', Array.isArray(items) ? { items, questions: items } : items),
    generateSessions: (data: EcRecord) => post('sessions/generate', data),
    rescheduleSession: (id: string, startTime: string, endTime?: string) =>
      put(`sessions/${id}/reschedule`, { startTime, newStartTime: startTime, endTime, newEndTime: endTime }),
    cancelSession: (id: string, reason?: string) => put(`sessions/${id}/cancel`, { reason }),
    weekSchedule: (params?: Record<string, any>) => get('schedule/week', params),
    attendanceOfSession: (sessionId: string) => get('attendance', { sessionId, maxResultCount: 200 }),
    markAttendance: (sessionId: string, items: EcRecord[]) =>
      post('attendance/mark', { sessionId, items: items.map((i) => ({ ...i, attendanceStatus: i.status })) }),
    payInvoice: (id: string, data: EcRecord) => post(`invoices/${id}/pay`, data),
    createVietQr: (data: EcRecord) => post('payments/vietqr', data),
    confirmPayment: (id: string, data: EcRecord = {}) => post(`payments/${id}/confirm`, data),
    calculatePayroll: async (data: EcRecord) => {
      try { return await post('payroll/calculate', data); }
      catch (e: any) { if (e?.response?.status === 404) return post('payroll', data); throw e; }
    },
    purchaseMembership: async (id: string, data: EcRecord) => {
      try { return await post(`memberships/${id}/purchase`, data); }
      catch (e: any) {
        if (e?.response?.status === 404) return post('memberships/purchase', { ...data, membershipId: id, packageId: id });
        throw e;
      }
    },
    reports: (kind: 'overview' | 'revenue' | 'attendance' | 'at-risk', params?: Record<string, any>) =>
      get(`reports/${kind}`, params),
    /** Báo cáo phụ huynh tuần/tháng (B7) — contract parent/reports/periodic. */
    parentPeriodicReports: async (
      period: EcParentReportPeriod, studentId?: string,
    ): Promise<EcParentPeriodicReport[]> => {
      const res: any = await get('parent/reports/periodic', { period, studentId: studentId || undefined });
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    /** Nguy cơ bỏ học + việc chăm sóc (B8) — contract reports/at-risk/*. */
    atRiskStudents: async (params?: Record<string, any>): Promise<EcPaged<EcAtRiskStudent>> =>
      normalizePaged<EcAtRiskStudent>(await get('reports/at-risk/students', params)),
    atRiskTasks: async (params?: Record<string, any>): Promise<EcPaged<EcAtRiskTask>> =>
      normalizePaged<EcAtRiskTask>(await get('reports/at-risk/tasks', params)),
    createAtRiskTask: async (data: EcAtRiskTaskCreate): Promise<EcAtRiskTask> => {
      const res: any = await post('reports/at-risk/tasks', data);
      return res?.result ?? res ?? {};
    },
    updateAtRiskTask: async (id: string, data: EcAtRiskTaskUpdate): Promise<EcAtRiskTask> => {
      const res: any = await put(`reports/at-risk/tasks/${id}`, data);
      return res?.result ?? res ?? {};
    },
    generateAtRiskTasks: async (minLevel = 'high'): Promise<EcAtRiskGenerateResult> => {
      const res: any = await post('reports/at-risk/tasks/generate', { minLevel });
      return res?.result ?? res ?? {};
    },
    leaderboards: (type = 'stars') => get('leaderboards', { type }),
    /** League tuần (B13) — contract league/admin/standings?weekStartDate=yyyy-MM-dd. */
    leagueAdminStandings: async (weekStartDate?: string): Promise<EcLeagueStandings> => {
      const res: any = await get('league/admin/standings',
        weekStartDate ? { weekStartDate } : undefined);
      const body = res?.result ?? res ?? {};
      if (Array.isArray(body)) return { entries: body, totalParticipants: body.length };
      return { ...body, entries: body.entries ?? body.items ?? [] };
    },
    renewalCandidates: async (params?: Record<string, any>): Promise<EcRenewalCandidate[]> => {
      const res: any = await get('renewals/candidates', params);
      if (Array.isArray(res)) return res;
      return res?.items ?? res?.result?.items ?? [];
    },
    createRenewalInvoice: (sourceType: string, sourceId: string, data: EcRecord = {}) =>
      post(`renewals/${sourceType}/${sourceId}/invoice`, data),
    remindRenewal: (sourceType: string, sourceId: string, data: EcRecord) =>
      post(`renewals/${sourceType}/${sourceId}/remind`, data),
    renewalReport: () => get<EcRenewalReport>('renewals/report'),
    reconciliationTransactions: async (params?: Record<string, any>): Promise<EcReconciliationList> => {
      const res: any = await get('reconciliation/transactions', params);
      const body = res?.result ?? res ?? {};
      if (Array.isArray(body)) return { items: body };
      return { items: body.items ?? [], summary: body.summary };
    },
    importReconciliation: async (sourceName: string | undefined, rows: EcReconciliationImportRow[]): Promise<EcReconciliationImportResult> => {
      const res: any = await post('reconciliation/import', { sourceName, rows });
      return res?.result ?? res ?? {};
    },
    reconciliationOpenInvoices: async (keyword?: string): Promise<EcOpenInvoice[]> => {
      const res: any = await get('reconciliation/open-invoices', keyword ? { keyword } : undefined);
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    matchReconciliation: (id: string, invoiceId: string) =>
      post(`reconciliation/transactions/${id}/match`, { invoiceId }),
    ignoreReconciliation: (id: string, reason?: string) =>
      post(`reconciliation/transactions/${id}/ignore`, { reason }),
    studentRequests: async (params?: Record<string, any>): Promise<EcPaged<EcStudentRequest>> =>
      normalizePaged<EcStudentRequest>(await get('student-requests', { skipCount: 0, maxResultCount: 100, ...params })),
    createStudentRequest: (data: EcStudentRequestCreate) => post<EcStudentRequest>('student-requests', data),
    approveStudentRequest: (id: string, data: { approvedAmount?: number; reviewNote?: string }) =>
      post<EcStudentRequest>(`student-requests/${id}/approve`, data),
    rejectStudentRequest: (id: string, reviewNote: string) =>
      post<EcStudentRequest>(`student-requests/${id}/reject`, { reviewNote }),
    cancelStudentRequest: (id: string) => post<EcStudentRequest>(`student-requests/${id}/cancel`, {}),
    receiptDocument: async (id: string): Promise<EcReceiptDocument> => {
      const res: any = await get(`receipts/${id}/document`);
      return res?.result ?? res ?? {};
    },
    /** Xin nghỉ duyệt + học bù tự chọn slot (B9) — contract parent/leave-requests, makeup/*. */
    leaveRequests: async (params?: Record<string, any>): Promise<EcPaged<EcLeaveRequest>> =>
      normalizePaged<EcLeaveRequest>(await get('parent/leave-requests', { skipCount: 0, maxResultCount: 20, ...params })),
    reviewLeaveRequest: async (id: string, data: EcLeaveReview): Promise<EcLeaveRequest> => {
      const res: any = await put(`parent/leave-requests/${id}/review`, data);
      return res?.result ?? res ?? {};
    },
    makeupCredits: async (studentId?: string): Promise<EcMakeupCredit[]> => {
      const res: any = await get('makeup/credits', studentId ? { studentId } : undefined);
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    makeupSlots: async (creditId: string, days = 14): Promise<EcMakeupSlot[]> => {
      const res: any = await get('makeup/slots', { creditId, days });
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    bookMakeup: (creditId: string, sessionId: string) => post('makeup/book', { creditId, sessionId }),
    cancelMakeupBooking: (creditId: string) => put(`makeup/bookings/${creditId}/cancel`, {}),
    /** Chứng chỉ hoàn thành khóa + bảng điểm (B10) — contract certificates/*. */
    certificates: async (params?: Record<string, any>): Promise<EcPaged<EcCertificate>> =>
      normalizePaged<EcCertificate>(await get('certificates', { skipCount: 0, maxResultCount: 20, ...params })),
    certificateCandidates: async (classId: string): Promise<EcCertificateCandidate[]> => {
      const res: any = await get('certificates/candidates', { classId });
      const body = res?.result ?? res ?? {};
      return Array.isArray(body) ? body : body.items ?? [];
    },
    issueCertificate: async (data: EcCertificateIssue): Promise<EcCertificate> => {
      const res: any = await post('certificates/issue', data);
      return res?.result ?? res ?? {};
    },
    revokeCertificate: async (id: string, reason: string): Promise<EcCertificate> => {
      const res: any = await post(`certificates/${id}/revoke`, { reason });
      return res?.result ?? res ?? {};
    },
    verifyCertificate: async (code: string): Promise<EcCertificateVerify> => {
      const res: any = await get(`certificates/verify/${encodeURIComponent(code.trim())}`);
      return res?.result ?? res ?? {};
    },
    /** Truyện & nghe tương tác (B12) — contract stories/*, quyền EnglishCenter.Stories.Manage. */
    stories: async (params?: Record<string, any>): Promise<EcPaged<EcStory>> =>
      normalizePaged<EcStory>(await get('stories', {
        skipCount: 0, maxResultCount: 200, includeUnpublished: true, ...params,
      })),
    storyAdmin: async (id: string): Promise<EcStoryAdmin> => {
      const res: any = await get(`stories/${id}/admin`);
      return res?.result ?? res ?? {};
    },
    createStory: async (data: EcStorySave): Promise<EcStoryAdmin> => {
      const res: any = await post('stories', data);
      return res?.result ?? res ?? {};
    },
    updateStory: async (id: string, data: EcStorySave): Promise<EcStoryAdmin> => {
      const res: any = await put(`stories/${id}`, data);
      return res?.result ?? res ?? {};
    },
    deleteStory: (id: string) => del(`stories/${id}`),
    /** Giới thiệu bạn bè (B14) — contract referral/admin, referral/stats,
     *  referral/{id}/convert, referral/{id}/reject. */
    referralAdmin: async (params?: Record<string, any>): Promise<EcPaged<EcReferral>> =>
      normalizePaged<EcReferral>(await get('referral/admin',
        { skipCount: 0, maxResultCount: 20, ...params })),
    referralStats: async (): Promise<EcReferralStats> => {
      const res: any = await get('referral/stats');
      return res?.result ?? res ?? {};
    },
    convertReferral: async (id: string, note?: string): Promise<EcReferralConvertResult> => {
      const res: any = await post(`referral/${id}/convert`, note ? { note } : {});
      return res?.result ?? res ?? {};
    },
    rejectReferral: async (id: string, reason: string): Promise<EcReferralRejectResult> => {
      const res: any = await post(`referral/${id}/reject`, { reason });
      return res?.result ?? res ?? {};
    },
    /** Sẵn sàng go-live (B17) — contract go-live/status. */
    goLiveStatus: async (): Promise<EcGoLiveStatus> =>
      unwrapEc<EcGoLiveStatus>(await get('go-live/status')) ?? {},
    getSettings: () => get<EcRecord>('settings'),
    updateSettings: (data: EcRecord) => put('settings', data),
  };
}
export type EnglishCenterApi = ReturnType<typeof useEnglishCenterApi>;
