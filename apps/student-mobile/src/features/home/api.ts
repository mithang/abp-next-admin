import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const getStudentDashboard = () =>
  apiRequest<AnyRecord>(ecPath('dashboard/student'));
export const getGamificationProfile = () =>
  apiRequest<AnyRecord>(ecPath('gamification/profile'));
export const checkIn = () =>
  apiRequest<AnyRecord>(ecPath('gamification/check-in'), { method: 'POST', body: {} });
export const feedPet = () =>
  apiRequest<AnyRecord>(ecPath('gamification/pet/feed'), { method: 'POST', body: {} });
export const redeemReward = (itemId?: string) =>
  apiRequest<AnyRecord>(ecPath('gamification/shop/redeem'), {
    method: 'POST',
    body: itemId ? { itemId } : {},
  });
export const getAchievements = () =>
  apiRequest<unknown>(ecPath('achievements'), { params: { maxResultCount: 50 } });
export const getLearningHistory = () =>
  apiRequest<unknown>(ecPath('learning-history'));
export const getNotifications = () =>
  apiRequest<unknown>('/api/notifications/my-notifilers', {
    params: { skipCount: 0, maxResultCount: 50 },
  });
