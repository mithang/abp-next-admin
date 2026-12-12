import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { LeaveFormInput } from './leave-makeup';
import { buildLeaveRequestPayload } from './leave-makeup';

export const getWeekSchedule = () => apiRequest<unknown>(ecPath('schedule/week'));
export const getSessions = () => {
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 864e5).toISOString();
  const to = new Date(now.getTime() + 30 * 864e5).toISOString();
  return apiRequest<unknown>(ecPath('sessions'), {
    params: { from, to, startDate: from, endDate: to, maxResultCount: 100 },
  });
};
export const getMyAttendance = () =>
  apiRequest<unknown>(ecPath('attendance'), { params: { maxResultCount: 50 } });

/**
 * B9 — Xin nghỉ + học bù tự chọn slot (contract chốt, camelCase).
 * studentId lấy từ dashboard/student.myStudent hoặc parent/children
 * (xem resolveStudentOptions); không biết thì bỏ trống để backend tự scope.
 */

/** GET parent/leave-requests?skipCount&maxResultCount&status= -> { totalCount, items }. */
export const getLeaveRequests = (status?: string) =>
  apiRequest<unknown>(ecPath('parent/leave-requests'), {
    params: { skipCount: 0, maxResultCount: 50, status },
  });

/** POST parent/leave-requests { studentId, sessionId?, fromDate, toDate, reason }. */
export const createLeaveRequest = (input: LeaveFormInput) =>
  apiRequest<unknown>(ecPath('parent/leave-requests'), {
    method: 'POST',
    body: buildLeaveRequestPayload(input),
  });

/** PUT parent/leave-requests/{id}/cancel — hủy đơn đang chờ duyệt. */
export const cancelLeaveRequest = (id: string) =>
  apiRequest<unknown>(ecPath(`parent/leave-requests/${encodeURIComponent(id)}/cancel`), {
    method: 'PUT',
    body: {},
  });

/** GET makeup/credits?studentId= -> { items: MakeupCreditItem[] }. */
export const getMakeupCredits = (studentId?: string) =>
  apiRequest<unknown>(ecPath('makeup/credits'), { params: { studentId } });

/** GET makeup/slots?creditId=&days=14 -> { items: MakeupSlotItem[] }. */
export const getMakeupSlots = (creditId: string, days = 14) =>
  apiRequest<unknown>(ecPath('makeup/slots'), { params: { creditId, days } });

/** POST makeup/book { creditId, sessionId }. */
export const bookMakeupSlot = (creditId: string, sessionId: string) =>
  apiRequest<unknown>(ecPath('makeup/book'), {
    method: 'POST',
    body: { creditId, sessionId },
  });

/** PUT makeup/bookings/{creditId}/cancel — hủy đặt học bù, credit về Available. */
export const cancelMakeupBooking = (creditId: string) =>
  apiRequest<unknown>(ecPath(`makeup/bookings/${encodeURIComponent(creditId)}/cancel`), {
    method: 'PUT',
    body: {},
  });
