import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const createBattle = () =>
  apiRequest<AnyRecord>(ecPath('battles'), { method: 'POST', body: {} });
export const joinBattle = (code: string) =>
  apiRequest<AnyRecord>(ecPath('battles/join'), {
    method: 'POST',
    body: { code, inviteCode: code },
  });
export const getBattleLeaderboard = () =>
  apiRequest<unknown>(ecPath('battles/leaderboard'));
export const getLeaderboard = (type: 'stars' | 'days' | 'friends') =>
  apiRequest<unknown>(ecPath('leaderboards'), { params: { type, maxResultCount: 50 } });
export const getFamilyGroups = () =>
  apiRequest<unknown>(ecPath('family-groups'), { params: { maxResultCount: 50 } });
export const createFamilyGroup = (name: string) =>
  apiRequest<AnyRecord>(ecPath('family-groups'), { method: 'POST', body: { name } });
export const inviteFamily = (id: string, emailOrCode: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('family-groups'), id, 'invite'), {
    method: 'POST',
    body: { email: emailOrCode, code: emailOrCode, inviteCode: emailOrCode },
  });
export const getFamilyReport = (id: string) =>
  apiRequest<unknown>(apiPath(ecPath('family-groups'), id, 'report'));
