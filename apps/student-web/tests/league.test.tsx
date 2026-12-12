import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  LeagueFeature,
  gameTypeSlug,
  gameTypeValue,
  parseFriends,
  parseIncomingBattles,
  parseLeague,
  tierProgress,
} from '@/features/league';
import { endpoints } from '@/lib/api/endpoints';

const pushMock = vi.fn();

vi.mock('@/lib/api/endpoints', () => ({
  GAME_TYPES: [
    'daily-listening',
    'sentence-builder',
    'word-match',
    'vocab-challenge',
    'grammar-battle',
  ],
  endpoints: {
    leagueMe: vi.fn(),
    leagueOptIn: vi.fn(),
    leagueOptOut: vi.fn(),
    challengeBattle: vi.fn(),
    incomingBattles: vi.fn(),
    acceptBattle: vi.fn(),
    friends: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: pushMock }),
}));

const leagueMeMock = vi.mocked(endpoints.leagueMe);
const optInMock = vi.mocked(endpoints.leagueOptIn);
const optOutMock = vi.mocked(endpoints.leagueOptOut);
const challengeMock = vi.mocked(endpoints.challengeBattle);
const incomingMock = vi.mocked(endpoints.incomingBattles);
const acceptMock = vi.mocked(endpoints.acceptBattle);
const friendsMock = vi.mocked(endpoints.friends);

const LEAGUE = {
  optedIn: true,
  weekStartDate: '2026-12-07',
  weekEndDate: '2026-12-13',
  tier: 'silver',
  tierNameVi: 'Hạng Bạc',
  tierNameEn: 'Silver League',
  myRank: 2,
  myWeeklyXp: 240,
  totalParticipants: 6,
  promotionCount: 5,
  entries: [
    { rank: 1, userId: 'u1', displayName: 'Lan Anh', weeklyXp: 420, isMe: false },
    { rank: 2, userId: 'me', displayName: 'Minh', weeklyXp: 240, isMe: true },
    { rank: 3, userId: 'u3', displayName: 'Tuấn', weeklyXp: 180, isMe: false },
    { rank: 4, userId: 'u4', displayName: 'Hà', weeklyXp: 90, isMe: false },
    { rank: 5, userId: 'u5', displayName: 'Phúc', weeklyXp: 60, isMe: false },
    { rank: 6, userId: 'u6', displayName: 'Chi', weeklyXp: 20, isMe: false },
  ],
};

const INCOMING = [
  {
    id: 'b1',
    inviteCode: 'ABC123',
    creatorUserId: 'u1',
    creatorDisplayName: 'Lan Anh',
    opponentUserId: 'me',
    gameType: 5,
    status: 1,
    expiresAt: '2026-12-13T10:00:00',
  },
];

const FRIENDS = [
  { userId: 'u1', displayName: 'Lan Anh', status: 2, isIncomingRequest: false, totalStars: 88, level: 7 },
  { userId: 'u9', displayName: 'Khoa', status: 1, isIncomingRequest: true, totalStars: 3, level: 1 },
];

function wrap(locale: 'vi' | 'en' = 'vi') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale={locale} messages={locale === 'en' ? enMessages : viMessages}>
        <LeagueFeature />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  leagueMeMock.mockResolvedValue(LEAGUE);
  incomingMock.mockResolvedValue(INCOMING);
  friendsMock.mockResolvedValue(FRIENDS);
  challengeMock.mockResolvedValue({ id: 'b2', gameType: 4 });
  acceptMock.mockResolvedValue({ id: 'b1', gameType: 5 });
  optInMock.mockResolvedValue({ optedIn: true, alreadyOptedIn: false });
  optOutMock.mockResolvedValue({ optedIn: false });
});

afterEach(() => cleanup());

describe('league parse thuần', () => {
  it('parseLeague + tierProgress theo ngưỡng 100/300/600/1000', () => {
    const league = parseLeague(LEAGUE);
    expect(league.tier).toBe('silver');
    expect(league.myRank).toBe(2);
    expect(league.entries).toHaveLength(6);
    expect(tierProgress(0)).toMatchObject({ nextThreshold: 100, remainingXp: 100, percent: 0 });
    expect(tierProgress(240)).toMatchObject({ currentThreshold: 100, nextThreshold: 300, remainingXp: 60 });
    expect(tierProgress(240).percent).toBeCloseTo(70);
    expect(tierProgress(999)).toMatchObject({ nextThreshold: 1000, remainingXp: 1 });
    expect(tierProgress(1500)).toMatchObject({ remainingXp: 0, percent: 100 });
    expect(tierProgress(1500).nextThreshold).toBeUndefined();
  });

  it('gameType enum số 1-5 <-> slug, parse incoming/friends', () => {
    expect(gameTypeSlug(1)).toBe('daily-listening');
    expect(gameTypeSlug(5)).toBe('grammar-battle');
    expect(gameTypeSlug('VocabChallenge')).toBe('vocab-challenge');
    expect(gameTypeSlug('word-match')).toBe('word-match');
    expect(gameTypeValue('grammar-battle')).toBe(5);
    expect(parseIncomingBattles(INCOMING)[0]).toMatchObject({
      id: 'b1',
      challengerName: 'Lan Anh',
      gameType: 'grammar-battle',
    });
    expect(parseFriends(FRIENDS)).toEqual([
      expect.objectContaining({ userId: 'u1', accepted: true }),
      expect.objectContaining({ userId: 'u9', accepted: false, isIncomingRequest: true }),
    ]);
  });
});

describe('trang League', () => {
  it('hero hạng/XP/còn XP lên hạng, podium, vùng thăng hạng top5, thách đấu + accept', async () => {
    wrap();
    expect(await screen.findByText('League tuần & thách đấu')).toBeTruthy();
    expect(await screen.findByText('Hạng Bạc')).toBeTruthy();
    expect(screen.getByText('#2')).toBeTruthy();
    expect(screen.getByText(/Còn 60 XP nữa/)).toBeTruthy();
    expect(screen.getByText(/Top 5 cuối tuần sẽ được thăng hạng/)).toBeTruthy();
    expect(screen.getAllByText('Vùng thăng hạng')).toHaveLength(5);
    // Podium + danh sách đều hiện top 3.
    expect(screen.getAllByText(/Lan Anh/).length).toBeGreaterThanOrEqual(2);

    // Thách đấu bạn bè trong danh sách bạn bè: chọn game → POST enum số.
    const challengeButtons = screen.getAllByRole('button', { name: /Thách đấu Lan Anh/ });
    fireEvent.click(challengeButtons[challengeButtons.length - 1]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Thử thách từ vựng' }));
    await waitFor(() =>
      expect(challengeMock).toHaveBeenCalledWith({ friendUserId: 'u1', gameType: 4 }),
    );
    expect(await screen.findByText(/Đã thách đấu Lan Anh/)).toBeTruthy();
    // Bạn đang chờ kết bạn không có nút thách đấu.
    expect(screen.queryByRole('button', { name: /Thách đấu Khoa/ })).toBeNull();
    expect(screen.getByText('Đang chờ bạn đồng ý')).toBeTruthy();

    // Accept lời thách đến → vào trận /games/grammar-battle.
    expect(screen.getByText('Lan Anh thách đấu bạn!')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Nhận thách đấu/ }));
    await waitFor(() => expect(acceptMock).toHaveBeenCalledWith('b1'));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/games/grammar-battle'));
  });

  it('chưa tham gia: xem trước + CTA tham gia gọi opt-in', async () => {
    leagueMeMock.mockResolvedValue({
      ...LEAGUE,
      optedIn: false,
      myRank: null,
      myWeeklyXp: 0,
      entries: LEAGUE.entries.filter((entry) => !entry.isMe),
    });
    incomingMock.mockResolvedValue([]);
    wrap();
    expect(await screen.findByText('Xem trước')).toBeTruthy();
    expect(screen.getByText(/đang xem trước League/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tham gia League/ }));
    await waitFor(() => expect(optInMock).toHaveBeenCalled());
    expect(await screen.findByText(/Chưa có lời thách đấu nào/)).toBeTruthy();
  });

  it('rời league cần xác nhận 2 bước; bản tiếng Anh đầy đủ', async () => {
    wrap('en');
    expect(await screen.findByText('Silver League')).toBeTruthy();
    expect(screen.getByText(/60 more XP/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Leave league/ }));
    expect(screen.getByText("Leave this week's league?")).toBeTruthy();
    const leaveButtons = screen.getAllByRole('button', { name: /Leave league/ });
    fireEvent.click(leaveButtons[leaveButtons.length - 1]!);
    await waitFor(() => expect(optOutMock).toHaveBeenCalled());
  });

  it('lỗi tải league hiện error state + thử lại', async () => {
    leagueMeMock.mockRejectedValue(new Error('boom'));
    wrap();
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeTruthy();
  });
});
