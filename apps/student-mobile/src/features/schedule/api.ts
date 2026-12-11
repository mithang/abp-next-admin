import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';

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
export const getMakeupCredits = () => apiRequest<unknown>(ecPath('makeup-credits'));
