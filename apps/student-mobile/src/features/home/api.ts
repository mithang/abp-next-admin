import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

/** GET dashboard/student → DashboardDto {metrics, upcomingSessions, outstandingInvoices, myStudent, children}. */
export const getStudentDashboard = () =>
  apiRequest<AnyRecord>(ecPath('dashboard/student'));
export const getParentDashboard = () =>
  apiRequest<AnyRecord>(ecPath('dashboard/parent'));

/** GET gamification/profile → GamificationProfileDto (tim/sao/linh thạch/XP/streak/thú cưng/hội viên). */
export const getGamificationProfile = () =>
  apiRequest<AnyRecord>(ecPath('gamification/profile'));
export const checkIn = () =>
  apiRequest<AnyRecord>(ecPath('gamification/check-in'), { method: 'POST', body: {} });
export const feedPet = () =>
  apiRequest<AnyRecord>(ecPath('gamification/pet/feed'), { method: 'POST', body: {} });
export const getPetDefinitions = () =>
  apiRequest<unknown>(ecPath('gamification/pet/definitions'));
export const adoptPet = (petDefinitionId: string, nickname?: string) =>
  apiRequest<AnyRecord>(ecPath('gamification/pet/adopt'), {
    method: 'POST',
    body: { petDefinitionId, nickname },
  });

export const getDailyChallenge = () =>
  apiRequest<AnyRecord>(ecPath('gamification/daily-challenge'));
export const claimDailyChallenge = () =>
  apiRequest<AnyRecord>(ecPath('gamification/daily-challenge/claim'), {
    method: 'POST',
    body: {},
  });

export const getShop = () => apiRequest<unknown>(ecPath('gamification/shop'));
export const redeemReward = (shopItemId: string) =>
  apiRequest<AnyRecord>(ecPath('gamification/shop/redeem'), {
    method: 'POST',
    body: { shopItemId },
  });
export const getLevels = () => apiRequest<unknown>(ecPath('gamification/levels'));
export const getMembershipBenefits = () =>
  apiRequest<AnyRecord>(ecPath('gamification/membership'));

export const getAchievements = () =>
  apiRequest<unknown>(ecPath('achievements'), { params: { maxResultCount: 50 } });
export const getLearningHistory = () =>
  apiRequest<AnyRecord>(ecPath('learning-history'));

export const getNotifications = () =>
  apiRequest<unknown>('/api/notifications/my-notifilers', {
    params: { skipCount: 0, maxResultCount: 50 },
  });

/** Phụ huynh: con liên kết + báo cáo. */
export const getParentChildren = () => apiRequest<unknown>(ecPath('parent/children'));
export const getParentReports = () => apiRequest<unknown>(ecPath('parent/reports'));
