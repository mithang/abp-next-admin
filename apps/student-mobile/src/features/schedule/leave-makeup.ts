import { asArray, asRecord, idOf, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * B9 — Xin nghỉ + học bù tự chọn slot (logic thuần, test được).
 * Contract backend (camelCase):
 * - GET  parent/leave-requests?skipCount&maxResultCount&status=
 *        -> { totalCount, items: LeaveRequestItem[] }
 * - POST parent/leave-requests { studentId, sessionId?, fromDate, toDate, reason }
 * - PUT  parent/leave-requests/{id}/cancel
 * - GET  makeup/credits?studentId= -> { items: MakeupCreditItem[] }
 * - GET  makeup/slots?creditId=&days=14 -> { items: MakeupSlotItem[] }
 * - POST makeup/book { creditId, sessionId }
 * - PUT  makeup/bookings/{creditId}/cancel
 */

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | string;
export type MakeupCreditStatus = 'Available' | 'Booked' | 'Used' | 'Expired' | string;

export interface LeaveRequestItem {
  id: string;
  studentId: string;
  studentName: string;
  sessionId: string;
  sessionDate: string;
  sessionTopic: string;
  className: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  reviewNote: string;
  creationTime: string;
}

export interface MakeupCreditItem {
  id: string;
  studentId: string;
  studentName: string;
  sourceSessionDate: string;
  sourceClassName: string;
  reason: string;
  status: MakeupCreditStatus;
  expiresAt: string;
  usedSessionDate: string;
  usedSessionStartMinutes: number | null;
  usedSessionEndMinutes: number | null;
  usedClassName: string;
}

export interface MakeupSlotItem {
  sessionId: string;
  classId: string;
  className: string;
  courseName: string;
  date: string;
  startMinutes: number | null;
  endMinutes: number | null;
  teacherName: string;
  roomName: string;
  topic: string;
  remainingSeats: number | null;
  maxStudents: number | null;
}

export interface StudentOption {
  id: string;
  name: string;
}

export interface UpcomingSessionOption {
  id: string;
  date: string;
  dateKey: string;
  topic: string;
  className: string;
  startMinutes: number | null;
  endMinutes: number | null;
  teacherName: string;
  roomName: string;
}

function numOrNull(rec: AnyRecord, keys: string[]): number | null {
  for (const key of keys) {
    const value = rec[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  return null;
}

/** Chuẩn hoá status backend (có thể là số enum hoặc chữ thường) về dạng PascalCase. */
export function normalizeLeaveStatus(raw: unknown): LeaveStatus {
  const value = String(raw ?? '').trim();
  const lower = value.toLowerCase();
  if (lower === 'pending' || value === '0') return 'Pending';
  if (lower === 'approved' || value === '1') return 'Approved';
  if (lower === 'rejected' || value === '2') return 'Rejected';
  if (lower === 'cancelled' || lower === 'canceled' || value === '3') return 'Cancelled';
  return value;
}

export function normalizeCreditStatus(raw: unknown): MakeupCreditStatus {
  const value = String(raw ?? '').trim();
  const lower = value.toLowerCase();
  if (lower === 'available' || value === '0') return 'Available';
  if (lower === 'booked' || value === '1') return 'Booked';
  if (lower === 'used' || value === '2') return 'Used';
  if (lower === 'expired' || value === '3') return 'Expired';
  return value;
}

export function parseLeaveRequests(data: unknown): LeaveRequestItem[] {
  return asArray(data, 'items')
    .map((rec) => ({
      id: idOf(rec),
      studentId: pickStr(rec, ['studentId']),
      studentName: pickStr(rec, ['studentName']),
      sessionId: pickStr(rec, ['sessionId']),
      sessionDate: pickStr(rec, ['sessionDate']),
      sessionTopic: pickStr(rec, ['sessionTopic']),
      className: pickStr(rec, ['className']),
      fromDate: pickStr(rec, ['fromDate']),
      toDate: pickStr(rec, ['toDate']),
      reason: pickStr(rec, ['reason']),
      status: normalizeLeaveStatus(rec.status),
      reviewNote: pickStr(rec, ['reviewNote']),
      creationTime: pickStr(rec, ['creationTime', 'createdAt']),
    }))
    .filter((item) => item.id);
}

export function parseMakeupCredits(data: unknown): MakeupCreditItem[] {
  return asArray(data, 'items')
    .map((rec) => ({
      id: idOf(rec),
      studentId: pickStr(rec, ['studentId']),
      studentName: pickStr(rec, ['studentName']),
      sourceSessionDate: pickStr(rec, ['sourceSessionDate']),
      sourceClassName: pickStr(rec, ['sourceClassName']),
      reason: pickStr(rec, ['reason']),
      status: normalizeCreditStatus(rec.status),
      expiresAt: pickStr(rec, ['expiresAt']),
      usedSessionDate: pickStr(rec, ['usedSessionDate']),
      usedSessionStartMinutes: numOrNull(rec, ['usedSessionStartMinutes']),
      usedSessionEndMinutes: numOrNull(rec, ['usedSessionEndMinutes']),
      usedClassName: pickStr(rec, ['usedClassName']),
    }))
    .filter((item) => item.id);
}

export function parseMakeupSlots(data: unknown): MakeupSlotItem[] {
  return asArray(data, 'items')
    .map((rec) => ({
      sessionId: pickStr(rec, ['sessionId', 'id']),
      classId: pickStr(rec, ['classId']),
      className: pickStr(rec, ['className']),
      courseName: pickStr(rec, ['courseName']),
      date: pickStr(rec, ['date']),
      startMinutes: numOrNull(rec, ['startMinutes']),
      endMinutes: numOrNull(rec, ['endMinutes']),
      teacherName: pickStr(rec, ['teacherName']),
      roomName: pickStr(rec, ['roomName']),
      topic: pickStr(rec, ['topic']),
      remainingSeats: numOrNull(rec, ['remainingSeats']),
      maxStudents: numOrNull(rec, ['maxStudents']),
    }))
    .filter((item) => item.sessionId)
    .sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;
      return (a.startMinutes ?? 0) - (b.startMinutes ?? 0);
    });
}

/** Số phút từ nửa đêm -> "HH:mm" (rỗng khi không có). */
export function minutesLabel(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  const total = Math.max(0, Math.floor(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeRangeLabel(
  startMinutes: number | null | undefined,
  endMinutes: number | null | undefined,
): string {
  const start = minutesLabel(startMinutes);
  const end = minutesLabel(endMinutes);
  if (start && end) return `${start}–${end}`;
  return start || end;
}

/** Ngày địa phương dạng YYYY-MM-DD (không lệch múi giờ như toISOString). */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Lấy YYYY-MM-DD từ chuỗi ngày/giờ backend; rỗng nếu không đọc được. */
export function dateKeyOf(value: string): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  if (match) return match[1];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : toDateKey(parsed);
}

export function isValidDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return (
    date.getFullYear() === Number(y) &&
    date.getMonth() === Number(m) - 1 &&
    date.getDate() === Number(d)
  );
}

/**
 * Buổi sắp tới để chọn xin nghỉ: từ hôm nay trở đi, sắp xếp gần nhất trước,
 * bỏ trùng id. `now` truyền vào để test xác định.
 */
export function upcomingSessionOptions(
  sessions: AnyRecord[],
  now: Date = new Date(),
  limit = 20,
): UpcomingSessionOption[] {
  const todayKey = toDateKey(now);
  const seen = new Set<string>();
  const options: UpcomingSessionOption[] = [];
  for (const rec of sessions) {
    const id = idOf(rec);
    const date = pickStr(rec, ['date', 'startTime', 'startsAt', 'startDate']);
    const dateKey = dateKeyOf(date);
    if (!id || !dateKey || dateKey < todayKey || seen.has(id)) continue;
    seen.add(id);
    options.push({
      id,
      date,
      dateKey,
      topic: pickStr(rec, ['topic']),
      className: pickStr(rec, ['className', 'courseName']),
      startMinutes: numOrNull(rec, ['startMinutes']),
      endMinutes: numOrNull(rec, ['endMinutes']),
      teacherName: pickStr(rec, ['teacherName', 'teacher']),
      roomName: pickStr(rec, ['roomName', 'room']),
    });
  }
  options.sort((a, b) => {
    const byDate = a.dateKey.localeCompare(b.dateKey);
    if (byDate !== 0) return byDate;
    return (a.startMinutes ?? 0) - (b.startMinutes ?? 0);
  });
  return options.slice(0, limit);
}

function studentNameOf(rec: AnyRecord): string {
  const full = pickStr(rec, ['fullName', 'studentName', 'displayName', 'name']);
  if (full) return full;
  return [pickStr(rec, ['firstName']), pickStr(rec, ['lastName', 'surname'])]
    .filter(Boolean)
    .join(' ');
}

/**
 * Nguồn studentId đúng của app:
 * - Học viên tự đăng nhập: `dashboard/student`.myStudent.id
 * - Phụ huynh: `parent/children` items[].id (hoặc dashboard.children)
 * Không có nguồn nào -> [] để UI để backend tự scope khi đọc và
 * không gửi POST thiếu studentId.
 */
export function resolveStudentOptions(
  dashboardData: unknown,
  childrenData: unknown,
): StudentOption[] {
  const dashboard = asRecord(dashboardData);
  const options: StudentOption[] = [];
  const seen = new Set<string>();
  const push = (rec: AnyRecord) => {
    const id = idOf(rec) || pickStr(rec, ['studentId']);
    if (!id || seen.has(id)) return;
    seen.add(id);
    options.push({ id, name: studentNameOf(rec) });
  };

  const myStudent = asRecord(dashboard.myStudent);
  if (Object.keys(myStudent).length) push(myStudent);

  const childItems = asArray(childrenData, 'items', 'children');
  const fallbackChildren = childItems.length ? childItems : asArray(dashboard, 'children');
  fallbackChildren.forEach(push);
  return options;
}

export type LeaveValidationError = 'student' | 'reason' | 'dates' | 'pastDate';

export interface LeaveFormInput {
  studentId: string;
  sessionId: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export function validateLeaveRequest(
  input: LeaveFormInput,
  now: Date = new Date(),
): LeaveValidationError[] {
  const errors: LeaveValidationError[] = [];
  if (!input.studentId.trim()) errors.push('student');
  if (input.reason.trim().length < 5) errors.push('reason');
  const from = input.fromDate.trim();
  const to = input.toDate.trim();
  if (!isValidDateKey(from) || !isValidDateKey(to) || to < from) {
    errors.push('dates');
  } else if (from < toDateKey(now)) {
    errors.push('pastDate');
  }
  return errors;
}

export function buildLeaveRequestPayload(input: LeaveFormInput): {
  studentId: string;
  sessionId?: string;
  fromDate: string;
  toDate: string;
  reason: string;
} {
  const sessionId = input.sessionId.trim();
  return {
    studentId: input.studentId.trim(),
    ...(sessionId ? { sessionId } : {}),
    fromDate: input.fromDate.trim(),
    toDate: input.toDate.trim(),
    reason: input.reason.trim(),
  };
}

export function availableCreditCount(credits: MakeupCreditItem[]): number {
  return credits.filter((credit) => credit.status === 'Available').length;
}

export function slotIsFull(slot: MakeupSlotItem): boolean {
  return slot.remainingSeats != null && slot.remainingSeats <= 0;
}

/** Đếm credit còn dùng được từ payload thô (cho thẻ tổng quan lịch học). */
export function makeupAvailableFromPayload(data: unknown): number {
  const credits = parseMakeupCredits(data);
  if (credits.length) return availableCreditCount(credits);
  const rec = asRecord(data);
  return pickNum(rec, ['credits', 'balance', 'count', 'remaining']);
}
