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

/** B13 League tuần opt-in: GET league/me, POST league/opt-in|opt-out. */
export const getMyLeague = () => apiRequest<unknown>(ecPath('league/me'));
export const optInLeague = () =>
  apiRequest<unknown>(ecPath('league/opt-in'), { method: 'POST', body: {} });
export const optOutLeague = () =>
  apiRequest<unknown>(ecPath('league/opt-out'), { method: 'POST', body: {} });

/** B14 Giới thiệu bạn bè: GET referral/me, POST referral/apply (tạo lead CRM). */
export const getMyReferral = () => apiRequest<unknown>(ecPath('referral/me'));
export const applyReferral = (body: {
  code: string;
  referredName: string;
  referredPhone: string;
  note?: string;
}) => apiRequest<unknown>(ecPath('referral/apply'), { method: 'POST', body });

/** B13 Thách đấu bạn bè: challenge / incoming / accept (vào flow phòng đấu hiện có). */
const GAME_TYPE_ENUM: Record<string, number> = {
  'daily-listening': 1,
  'sentence-builder': 2,
  'word-match': 3,
  'vocab-challenge': 4,
  'grammar-battle': 5,
};
export const challengeFriend = (friendUserId: string, gameType: string) =>
  apiRequest<AnyRecord>(ecPath('battles/challenge'), {
    method: 'POST',
    body: { friendUserId, gameType: GAME_TYPE_ENUM[gameType] ?? 5 },
  });
export const getIncomingBattles = () => apiRequest<unknown>(ecPath('battles/incoming'));
export const acceptBattle = (battleId: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('battles'), battleId, 'accept'), {
    method: 'POST',
    body: {},
  });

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
