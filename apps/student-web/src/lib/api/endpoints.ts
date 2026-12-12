import { api } from './client';
import type { ApiRecord } from './types';

/**
 * Endpoint English Center đúng CONTRACT.md (base: /api/english-center).
 * Chỉ khai báo phần student-web dùng; admin/teacher dùng app riêng.
 */

export const GAME_TYPES = [
  'daily-listening',
  'sentence-builder',
  'word-match',
  'vocab-challenge',
  'grammar-battle',
] as const;
export type GameType = (typeof GAME_TYPES)[number];

export const endpoints = {
  // Công khai (SEO/SSG + form học thử)
  publicCourses: () => api.getAnonymous('courses', { maxResultCount: 50 }),
  bookTrial: (body: ApiRecord) => api.postAnonymous('appointments', body),

  // Dashboard / gamification
  studentDashboard: () => api.get('dashboard/student'),
  parentDashboard: () => api.get('dashboard/parent'),
  gamificationProfile: () => api.get('gamification/profile'),
  checkIn: () => api.post('gamification/check-in'),
  feedPet: () => api.post('gamification/pet/feed'),
  redeemShop: (body: ApiRecord) => api.post('gamification/shop/redeem', body),
  achievements: () => api.get('achievements'),
  dailyChallenge: () => api.get('gamification/daily-challenge'),
  claimDailyChallenge: () => api.post('gamification/daily-challenge/claim'),
  weakness: () => api.get('learning/weakness'),
  pet: () => api.get('gamification/pet'),
  shop: () => api.get('gamification/shop'),
  learningHistory: (period: 'week' | 'month') =>
    api.get('learning-history', { period }),

  // Lộ trình & học chương
  learningPath: () => api.get('learning/path'),
  startChapter: (chapterId: string) => api.post(`learning/chapters/${chapterId}/start`),
  submitAttempt: (body: ApiRecord) => api.post('learning/attempts', body),
  // B6: chấm từng câu — server khóa đáp án lần check đầu, check lại trả
  // alreadyChecked=true; tim/sao/sổ sai chỉ tính ở submit cuối.
  checkAnswer: (
    attemptId: string,
    body: { questionId: string; userAnswerJson: string; timeSpentSeconds: number },
  ) => api.post(`learning/attempts/${encodeURIComponent(attemptId)}/check-answer`, body),
  wrongAnswers: (type?: string) =>
    api.get('wrong-answers', {
      type: type ? Number(type) || undefined : undefined,
      maxResultCount: 100,
      includeResolved: true,
    }),
  practiceWrongAnswers: (body: ApiRecord) => api.post('wrong-answers/practice', body),

  // Trò chơi: start rồi nộp đáp án qua learning/attempts.
  // CONTRACT không ghi method của start — thử POST, backend chỉ nhận GET thì fallback.
  startGame: async (game: GameType) => {
    try {
      return await api.post(`games/${game}/start`);
    } catch (error) {
      if (error instanceof Error && 'status' in error && (error as { status: number }).status === 405) {
        return api.get(`games/${game}/start`);
      }
      throw error;
    }
  },

  // SRS / homework / exams / placement
  srsQueue: () => api.get('srs/queue'),
  srsReview: (body: ApiRecord) => api.post('srs/review', body),
  vocabulary: () => api.get('vocabulary', { maxResultCount: 100 }),
  homeworks: () => api.get('homeworks', { maxResultCount: 100 }),
  submitHomework: (body: ApiRecord) => api.post('homeworks/submit', body),
  exams: () => api.get('exams', { maxResultCount: 50 }),
  submitExam: (examId: string, body: ApiRecord) => api.post(`exams/${examId}/submit`, body),
  placementStart: () => api.post('placement/start'),
  placementAnswer: (id: string, body: ApiRecord) =>
    api.post(`placement/${id}/answer`, body),
  placementResult: (id: string) => api.get(`placement/${id}/result`),

  // AI (chưa cấu hình key → lỗi EnglishCenter:AiNotConfigured)
  aiQuota: () => api.get('ai/quota'),
  aiPronunciationText: (body: ApiRecord) => api.post('ai/pronunciation', body),
  aiPronunciationAudio: (formData: FormData) => api.postForm('ai/pronunciation', formData),
  aiWriting: (body: ApiRecord) => api.post('ai/writing', body),
  aiExplain: (body: ApiRecord) => api.post('ai/explain', body),

  // Lịch / điểm danh
  sessions: (from: string, to: string) => api.get('sessions', { from, to }),
  scheduleWeek: () => api.get('schedule/week'),
  attendanceOfStudent: (studentId: string) => api.get(`attendance/student/${studentId}`),
  // Xin nghỉ + học bù tự chọn slot (B9). studentId bỏ trống = chính học viên.
  leaveRequests: (status?: string) =>
    api.get('parent/leave-requests', { skipCount: 0, maxResultCount: 50, status }),
  cancelLeaveRequest: (id: string) =>
    api.put(`parent/leave-requests/${encodeURIComponent(id)}/cancel`),
  makeupCredits: (studentId?: string) => api.get('makeup/credits', { studentId }),
  makeupSlots: (creditId: string, days = 14) => api.get('makeup/slots', { creditId, days }),
  bookMakeup: (body: { creditId: string; sessionId: string }) => api.post('makeup/book', body),
  cancelMakeupBooking: (creditId: string) =>
    api.put(`makeup/bookings/${encodeURIComponent(creditId)}/cancel`),

  // Học phí / VietQR / hội viên
  invoices: () => api.get('invoices', { maxResultCount: 100 }),
  debts: () => api.get('debts'),
  receipts: () => api.get('receipts', { maxResultCount: 50 }),
  createVietQr: (body: ApiRecord) => api.post('payments/vietqr', body),
  confirmPayment: (paymentId: string) => api.post(`payments/${paymentId}/confirm`),
  memberships: () => api.get('memberships'),
  purchaseMembership: (body: ApiRecord) => api.post('memberships/purchase', body),
  // Nhắc tái đăng ký/gia hạn của chính học viên/phụ huynh (lớp + gói hội viên).
  // Backend cũ chưa có route này → 404; UI ẩn lặng thay vì vỡ trang.
  renewalsMy: () => api.get('renewals/my'),
  // Biên lai chi tiết (B4) + yêu cầu của tôi: hoàn phí/bảo lưu/chuyển lớp.
  // student-requests/my có thể 403/404 nếu backend chưa mở cổng học viên —
  // UI hiện thông điệp liên hệ trung tâm thay vì vỡ trang.
  receiptDocument: (id: string) => api.get(`receipts/${encodeURIComponent(id)}/document`),
  studentRequestsMy: () => api.get('student-requests/my', { maxResultCount: 50 }),
  createStudentRequest: (body: ApiRecord) => api.post('student-requests/my', body),
  // Hủy yêu cầu đang chờ duyệt của chính mình (backend kiểm tra mapping portal).
  cancelStudentRequest: (id: string) =>
    api.post(`student-requests/${encodeURIComponent(id)}/cancel`),
  // Lớp đích khi chuyển lớp (học viên có quyền Classes; chỉ lấy lớp Active ở UI).
  classes: () => api.get('classes', { maxResultCount: 200 }),

  // Gia đình / xếp hạng / battle
  familyGroups: () => api.get('family-groups'),
  createFamilyGroup: (body: ApiRecord) => api.post('family-groups', body),
  inviteFamily: (id: string, body: ApiRecord) => api.post(`family-groups/${id}/invite`, body),
  familyReport: (id: string) => api.get(`family-groups/${id}/report`),
  leaderboard: (type: 'stars' | 'days' | 'friends') => api.get('leaderboards', { type }),
  createBattle: (body: ApiRecord) => api.post('battles', body),
  joinBattle: (body: ApiRecord) => api.post('battles/join', body),
  battleLeaderboard: () => api.get('battles/leaderboard'),
  // Bạn bè thật (FriendDto {userId, displayName, status, isIncomingRequest...}).
  friends: () => api.get('gamification/friends'),

  // League tuần opt-in + thách đấu bạn bè (B13 contract).
  // gameType gửi số enum GameType hiện có: 1 daily-listening · 2 sentence-builder
  // · 3 word-match · 4 vocab-challenge · 5 grammar-battle (khớp BattleDto.gameType).
  leagueMe: () => api.get('league/me'),
  leagueOptIn: () => api.post('league/opt-in'),
  leagueOptOut: () => api.post('league/opt-out'),
  challengeBattle: (body: { friendUserId: string; gameType: number }) =>
    api.post('battles/challenge', body),
  incomingBattles: () => api.get('battles/incoming'),
  acceptBattle: (id: string) => api.post(`battles/${encodeURIComponent(id)}/accept`),

  // Giới thiệu bạn bè (B14 contract): mã + nội dung chia sẻ của chính học viên,
  // nộp bạn bè bằng mã của chính mình → tạo lead CRM, thưởng linh thạch khi
  // bạn chuyển đổi. alreadyExisted=true nếu SĐT đã được giới thiệu trước đó.
  referralMe: () => api.get('referral/me'),
  referralApply: (body: {
    code: string;
    referredName: string;
    referredPhone: string;
    note?: string;
  }) => api.post('referral/apply', body),

  // Thông báo & phụ huynh.
  // CONTRACT chưa liệt kê endpoint notifications riêng cho EC — dùng route
  // notifications dưới base EC (module Notifications sẵn có); lỗi sẽ hiện
  // empty/error state thân thiện thay vì màn hình trắng.
  notifications: () => api.get('../notifications/my-notifilers', { maxResultCount: 50 }),
  parentChildren: () => api.get('parent/children'),
  parentReports: () => api.get('parent/reports'),
  // Báo cáo tuần/tháng từng con (B7); studentId bỏ trống = mọi con đã liên kết.
  parentPeriodicReports: (period: 'week' | 'month', studentId?: string) =>
    api.get('parent/reports/periodic', { period, studentId }),
  // POST {studentId, sessionId?, fromDate, toDate, reason} (B9 contract).
  parentLeaveRequest: (body: ApiRecord) => api.post('parent/leave-requests', body),

  // Chứng chỉ hoàn thành khóa + bảng điểm (B10 contract).
  // studentId bỏ trống = chính học viên; phụ huynh truyền id của con đã chọn.
  parentCertificates: (studentId?: string) =>
    api.get('parent/certificates', { studentId }),
  parentTranscript: (studentId?: string) =>
    api.get('parent/transcript', { studentId }),
  // Xác thực chứng chỉ công khai bằng mã in trên chứng chỉ (không cần đăng nhập).
  verifyCertificate: (code: string) =>
    api.getAnonymous(`certificates/verify/${encodeURIComponent(code.trim())}`),

  // Truyện tương tác & nghe hằng ngày (B12 contract).
  // stage 1 Nhập môn · 2 Sơ cấp · 3 Nâng cao · 4 Cao cấp; bỏ trống = tất cả.
  stories: (stage?: number) =>
    api.get('stories', { stage, skipCount: 0, maxResultCount: 200 }),
  storyDaily: () => api.get('stories/daily'),
  story: (id: string) => api.get(`stories/${encodeURIComponent(id)}`),
  // answers[i] = chỉ số đáp án chọn cho câu i; server chấm + cộng XP/linh thạch
  // một lần (alreadyCompleted=true nếu đã nhận thưởng trước đó).
  completeStory: (id: string, answers: number[]) =>
    api.post(`stories/${encodeURIComponent(id)}/complete`, { answers }),
};
