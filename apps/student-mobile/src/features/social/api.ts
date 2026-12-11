import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

/** Battles: tạo phòng (BattleDto có inviteCode), vào bằng mã, bảng xếp hạng đấu. */
export const createBattle = () =>
  apiRequest<AnyRecord>(ecPath('battles'), { method: 'POST', body: {} });
export const joinBattle = (inviteCode: string) =>
  apiRequest<AnyRecord>(ecPath('battles/join'), {
    method: 'POST',
    body: { inviteCode },
  });
export const getBattleLeaderboard = () =>
  apiRequest<unknown>(ecPath('battles/leaderboard'));
export const getMyBattles = () => apiRequest<unknown>(ecPath('battles'));

/** GET leaderboards?type=stars|days|friends → PagedResult<LeaderboardEntryDto>. */
export const getLeaderboard = (type: 'stars' | 'days' | 'friends') =>
  apiRequest<unknown>(ecPath('leaderboards'), { params: { type, maxResultCount: 50 } });

export const getFriends = () => apiRequest<unknown>(ecPath('gamification/friends'));

/** Family groups: danh sách của tôi, tạo, tham gia bằng mã mời, báo cáo con. */
export const getFamilyGroups = () => apiRequest<unknown>(ecPath('family-groups'));
export const createFamilyGroup = (name: string) =>
  apiRequest<AnyRecord>(ecPath('family-groups'), { method: 'POST', body: { name } });
export const joinFamilyGroup = (inviteCode: string) =>
  apiRequest<AnyRecord>(ecPath('family-groups/join'), {
    method: 'POST',
    body: { inviteCode },
  });
export const getFamilyReport = (id: string) =>
  apiRequest<unknown>(apiPath(ecPath('family-groups'), id, 'report'));
