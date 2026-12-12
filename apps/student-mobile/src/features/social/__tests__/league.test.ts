import {
  daysLeftInWeek,
  formatLeagueDate,
  isPromotionRank,
  leagueTierGradient,
  leagueTierName,
  parseBattleResult,
  parseFriends,
  parseIncomingBattles,
  parseLeagueMe,
  xpToPromotionZone,
} from '../league';

const leagueDto = {
  optedIn: true,
  weekStartDate: '2026-12-07',
  weekEndDate: '2026-12-13',
  tier: 'gold',
  tierNameVi: 'League Vàng',
  tierNameEn: 'Gold League',
  myRank: 7,
  myWeeklyXp: 320,
  totalParticipants: 24,
  promotionCount: 5,
  entries: [
    { rank: 2, userId: 'u2', displayName: 'Bình', weeklyXp: 540, isMe: false },
    { rank: 1, userId: 'u1', displayName: 'An', weeklyXp: 610, isMe: false },
    { rank: 5, userId: 'u5', displayName: 'Hà', weeklyXp: 400, isMe: false },
    { rank: 7, userId: 'me', displayName: 'Tôi', weeklyXp: 320, isMe: true },
  ],
};

describe('parseLeagueMe (B13 contract)', () => {
  it('parses contract fields and sorts entries by rank', () => {
    const league = parseLeagueMe(leagueDto);
    expect(league.optedIn).toBe(true);
    expect(league.myRank).toBe(7);
    expect(league.myWeeklyXp).toBe(320);
    expect(league.totalParticipants).toBe(24);
    expect(league.promotionCount).toBe(5);
    expect(league.entries.map((e) => e.rank)).toEqual([1, 2, 5, 7]);
    expect(league.entries[3].isMe).toBe(true);
    expect(leagueTierName(league, 'vi')).toBe('League Vàng');
    expect(leagueTierName(league, 'en')).toBe('Gold League');
  });

  it('defaults promotion to top 5 and rank to null when not opted in', () => {
    const league = parseLeagueMe({ optedIn: false, entries: [] });
    expect(league.optedIn).toBe(false);
    expect(league.myRank).toBeNull();
    expect(league.promotionCount).toBe(5);
    expect(league.entries).toEqual([]);
  });

  it('derives myRank from isMe entry when myRank is missing', () => {
    const league = parseLeagueMe({
      optedIn: true,
      entries: [{ rank: 3, userId: 'me', displayName: 'Tôi', weeklyXp: 100, isMe: true }],
    });
    expect(league.myRank).toBe(3);
  });
});

describe('promotion zone', () => {
  it('marks top promotionCount ranks', () => {
    expect(isPromotionRank(5, 5)).toBe(true);
    expect(isPromotionRank(6, 5)).toBe(false);
    expect(isPromotionRank(0, 5)).toBe(false);
  });

  it('computes XP needed to pass the promotion cutoff', () => {
    // cutoff rank 5 has 400 XP, I have 320 → need 81
    expect(xpToPromotionZone(parseLeagueMe(leagueDto))).toBe(81);
  });

  it('returns null inside the zone or when not opted in', () => {
    expect(xpToPromotionZone(parseLeagueMe({ ...leagueDto, myRank: 3 }))).toBeNull();
    expect(xpToPromotionZone(parseLeagueMe({ ...leagueDto, optedIn: false }))).toBeNull();
  });
});

describe('league helpers', () => {
  it('maps tier names to gradients', () => {
    expect(leagueTierGradient('gold', 'League Vàng')).toBe('amber');
    expect(leagueTierGradient('diamond')).toBe('hero');
    expect(leagueTierGradient('bronze')).toBe('orange');
    expect(leagueTierGradient('unknown')).toBe('violet');
  });

  it('counts days left including the end date', () => {
    expect(daysLeftInWeek('2026-12-13', new Date('2026-12-12T10:00:00'))).toBe(2);
    expect(daysLeftInWeek('2026-12-13', new Date('2026-12-13T10:00:00'))).toBe(1);
    expect(daysLeftInWeek('', new Date())).toBeNull();
    expect(daysLeftInWeek('not-a-date', new Date())).toBeNull();
  });

  it('formats week dates per language', () => {
    expect(formatLeagueDate('2026-12-07', 'vi')).toContain('07');
    expect(formatLeagueDate('', 'vi')).toBe('');
  });
});

describe('friends + battles', () => {
  it('parses friends, drops self and rows without userId', () => {
    const friends = parseFriends({
      items: [
        { userId: 'f1', displayName: 'Lan', level: 4, currentStreak: 9, totalStars: 120, isOnline: true },
        { friendUserId: 'f2', displayName: 'Minh' },
        { userId: 'me', displayName: 'Tôi', isCurrentUser: true },
        { displayName: 'Không id' },
      ],
    });
    expect(friends.map((f) => f.userId)).toEqual(['f1', 'f2']);
    expect(friends[0]).toMatchObject({ level: 4, currentStreak: 9, isOnline: true });
    expect(friends[1].level).toBe(1);
  });

  it('parses incoming battles and drops finished ones', () => {
    const incoming = parseIncomingBattles([
      {
        id: 'b1',
        challengerUserId: 'f1',
        challengerDisplayName: 'Lan',
        gameType: 'grammar-battle',
        status: 'pending',
        inviteCode: 'ABC123',
      },
      { id: 'b2', challengerName: 'Minh', gameType: 'word-match', status: 'completed' },
      { challengerName: 'Thiếu id', status: 'pending' },
    ]);
    expect(incoming).toHaveLength(1);
    expect(incoming[0]).toMatchObject({ id: 'b1', challengerName: 'Lan', inviteCode: 'ABC123' });
  });

  it('parses challenge/accept battle result', () => {
    expect(
      parseBattleResult({ id: 'b9', inviteCode: 'XYZ789', gameType: 'vocab-challenge', opponentDisplayName: 'Hà' }),
    ).toMatchObject({ id: 'b9', inviteCode: 'XYZ789', gameType: 'vocab-challenge', opponentName: 'Hà' });
    expect(parseBattleResult(null).inviteCode).toBe('');
  });
});
