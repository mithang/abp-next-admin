import { asArray, asRecord, pickBool, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';
import type { GradientName } from '../../components/design/theme';

/**
 * B13 — League tuần (opt-in) + thách đấu bạn bè.
 * Parse phòng thủ theo CONTRACT camelCase, đồng thời chịu được biến thể
 * field của DTO battle/friends hiện có (items/entries, isCurrentUser...).
 */

export interface LeagueEntry {
  rank: number;
  userId: string;
  displayName: string;
  weeklyXp: number;
  isMe: boolean;
}

export interface LeagueMe {
  optedIn: boolean;
  weekStartDate: string;
  weekEndDate: string;
  tier: string;
  tierNameVi: string;
  tierNameEn: string;
  /** null khi chưa tham gia / chưa có hạng. */
  myRank: number | null;
  myWeeklyXp: number;
  totalParticipants: number;
  promotionCount: number;
  entries: LeagueEntry[];
}

export const DEFAULT_PROMOTION_COUNT = 5;

export function parseLeagueEntry(raw: AnyRecord, index = 0): LeagueEntry {
  return {
    rank: pickNum(raw, ['rank'], index + 1) || index + 1,
    userId: pickStr(raw, ['userId', 'friendUserId', 'studentUserId', 'id']),
    displayName: pickStr(raw, ['displayName', 'studentName', 'userName', 'name']),
    weeklyXp: pickNum(raw, ['weeklyXp', 'xp', 'experiencePoints', 'score', 'points']),
    isMe: pickBool(raw, ['isMe', 'isCurrentUser', 'isSelf']),
  };
}

export function parseLeagueMe(data: unknown): LeagueMe {
  const rec = asRecord(data);
  const entries = asArray(rec, 'entries')
    .map((row, i) => parseLeagueEntry(row, i))
    .sort((a, b) => a.rank - b.rank || b.weeklyXp - a.weeklyXp);
  const rawRank = rec.myRank;
  const myRank =
    typeof rawRank === 'number' && rawRank > 0
      ? rawRank
      : entries.find((e) => e.isMe)?.rank ?? null;
  const promotion = pickNum(rec, ['promotionCount', 'promotionSlots']);
  return {
    optedIn: pickBool(rec, ['optedIn', 'isOptedIn', 'joined']),
    weekStartDate: pickStr(rec, ['weekStartDate', 'weekStart', 'startDate']),
    weekEndDate: pickStr(rec, ['weekEndDate', 'weekEnd', 'endDate']),
    tier: pickStr(rec, ['tier', 'tierCode', 'leagueTier']),
    tierNameVi: pickStr(rec, ['tierNameVi', 'tierName', 'leagueNameVi']),
    tierNameEn: pickStr(rec, ['tierNameEn', 'tierName', 'leagueNameEn']),
    myRank,
    myWeeklyXp: pickNum(rec, ['myWeeklyXp', 'weeklyXp', 'myXp']),
    totalParticipants: pickNum(rec, ['totalParticipants', 'participantCount'], entries.length),
    promotionCount: promotion > 0 ? promotion : DEFAULT_PROMOTION_COUNT,
    entries,
  };
}

export function leagueTierName(league: LeagueMe, language: string): string {
  return language.startsWith('en')
    ? league.tierNameEn || league.tierNameVi || league.tier
    : league.tierNameVi || league.tierNameEn || league.tier;
}

/** Gradient hero theo hạng league (khớp tên tier vi/en phổ biến, fallback violet). */
export function leagueTierGradient(tier: string, tierName = ''): GradientName {
  const key = `${tier} ${tierName}`.toLowerCase();
  if (/diamond|kim cương|master|cao thủ|legend|huyền thoại/.test(key)) return 'hero';
  if (/gold|vàng|platinum|bạch kim/.test(key)) return 'amber';
  if (/silver|bạc|emerald|ngọc/.test(key)) return 'teal';
  if (/ruby|hồng ngọc|sapphire/.test(key)) return 'pink';
  if (/bronze|đồng/.test(key)) return 'orange';
  return 'violet';
}

export function isPromotionRank(rank: number, promotionCount: number): boolean {
  return rank > 0 && rank <= Math.max(1, promotionCount);
}

/**
 * XP còn thiếu để vào vùng thăng hạng: vượt người ở hạng promotionCount
 * thêm 1 XP. null khi đã trong vùng / chưa có hạng / chưa đủ dữ liệu.
 */
export function xpToPromotionZone(league: LeagueMe): number | null {
  if (!league.optedIn || league.myRank == null) return null;
  if (isPromotionRank(league.myRank, league.promotionCount)) return null;
  const cutoff = league.entries.find((e) => e.rank === league.promotionCount);
  if (!cutoff) return null;
  return Math.max(1, cutoff.weeklyXp - league.myWeeklyXp + 1);
}

/** Số ngày còn lại tới cuối tuần league (làm tròn lên, không âm). */
export function daysLeftInWeek(weekEndDate: string, now = new Date()): number | null {
  if (!weekEndDate) return null;
  const end = new Date(weekEndDate);
  if (Number.isNaN(end.getTime())) return null;
  // weekEndDate có thể là ngày thuần (yyyy-MM-dd) → tính hết ngày đó.
  if (/^\d{4}-\d{2}-\d{2}$/.test(weekEndDate.trim())) end.setHours(23, 59, 59, 999);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

/** Định dạng ngày thuần/datetime theo ngôn ngữ UI, không kèm giờ. */
export function formatLeagueDate(value: string, language: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/* ---------------- Bạn bè + thách đấu ---------------- */

export interface FriendEntry {
  userId: string;
  displayName: string;
  level: number;
  currentStreak: number;
  totalStars: number;
  battleWins: number;
  isOnline: boolean;
}

/** GET gamification/friends — bỏ chính mình và dòng thiếu userId (không thách được). */
export function parseFriends(data: unknown): FriendEntry[] {
  return asArray(data, 'friends', 'items')
    .filter((row) => !pickBool(row, ['isMe', 'isCurrentUser', 'isSelf']))
    .map((row) => ({
      userId: pickStr(row, ['userId', 'friendUserId', 'studentUserId', 'id']),
      displayName: pickStr(row, ['displayName', 'studentName', 'userName', 'name']),
      level: pickNum(row, ['level', 'currentLevel'], 1) || 1,
      currentStreak: pickNum(row, ['currentStreak', 'streak', 'streakDays']),
      totalStars: pickNum(row, ['totalStars', 'stars']),
      battleWins: pickNum(row, ['battleWins', 'wins']),
      isOnline: pickBool(row, ['isOnline', 'online']),
    }))
    .filter((f) => f.userId.length > 0);
}

export interface IncomingBattle {
  id: string;
  challengerUserId: string;
  challengerName: string;
  gameType: string;
  status: string;
  inviteCode: string;
  createdAt: string;
}

/** GET battles/incoming — chỉ giữ lời thách còn nhận được (pending/rỗng). */
export function parseIncomingBattles(data: unknown): IncomingBattle[] {
  return asArray(data, 'battles', 'incoming', 'items')
    .map((row) => ({
      id: pickStr(row, ['id', 'battleId']),
      challengerUserId: pickStr(row, [
        'challengerUserId',
        'fromUserId',
        'opponentUserId',
        'creatorUserId',
        'hostUserId',
      ]),
      challengerName: pickStr(row, [
        'creatorDisplayName',
        'challengerDisplayName',
        'challengerName',
        'fromDisplayName',
        'hostDisplayName',
      ]),
      gameType: pickStr(row, ['gameType', 'game', 'type']),
      status: pickStr(row, ['status', 'state']).toLowerCase(),
      inviteCode: pickStr(row, ['inviteCode', 'code', 'roomCode']),
      createdAt: pickStr(row, ['createdAt', 'creationTime', 'challengedAt']),
    }))
    .filter((b) => b.id.length > 0)
    .filter((b) => !b.status || ['pending', 'waiting', 'invited', 'open', '0', '1'].includes(b.status));
}

export interface BattleResult {
  id: string;
  inviteCode: string;
  gameType: string;
  opponentName: string;
  status: string;
}

/** Response của challenge/accept/create/join: BattleDto (inviteCode...). */
export function parseBattleResult(data: unknown): BattleResult {
  const rec = asRecord(data);
  const battle = asRecord(rec.battle ?? rec);
  return {
    id: pickStr(battle, ['id', 'battleId']),
    inviteCode: pickStr(battle, ['inviteCode', 'code', 'roomCode']),
    gameType: pickStr(battle, ['gameType', 'game', 'type']),
    opponentName: pickStr(battle, [
      'opponentDisplayName',
      'opponentName',
      'challengerDisplayName',
      'challengerName',
      'friendDisplayName',
      'displayName',
    ]),
    status: pickStr(battle, ['status', 'state']),
  };
}
