'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowUpCircle,
  CalendarDays,
  Check,
  Crown,
  LogOut,
  Medal,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Mascot } from '@/components/gamification/mascot';
import { SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints, GAME_TYPES, type GameType } from '@/lib/api/endpoints';
import { asList, asRecord, bool, idOf, list, num, str, type ApiRecord } from '@/lib/api/types';
import { cn, formatDate, formatNumber } from '@/lib/utils';

/** Ngưỡng XP tuần lên hạng (tier) kế tiếp theo B13 contract. */
export const TIER_THRESHOLDS = [100, 300, 600, 1000] as const;

export interface LeagueEntry {
  rank: number;
  userId: string;
  displayName: string;
  weeklyXp: number;
  isMe: boolean;
}

export interface LeagueMe {
  optedIn: boolean;
  weekStartDate?: string;
  weekEndDate?: string;
  tier?: string;
  tierNameVi?: string;
  tierNameEn?: string;
  myRank?: number;
  myWeeklyXp: number;
  totalParticipants: number;
  promotionCount: number;
  entries: LeagueEntry[];
}

export function parseLeague(data: unknown): LeagueMe {
  const record = asRecord(data);
  const entries = list(record, 'entries')
    .map((entry, index) => ({
      rank: num(entry, 'rank', 'position') ?? index + 1,
      userId: str(entry, 'userId', 'friendUserId') ?? '',
      displayName: str(entry, 'displayName', 'studentName', 'name', 'username') ?? '—',
      weeklyXp: num(entry, 'weeklyXp', 'xp', 'score') ?? 0,
      isMe: bool(entry, 'isMe', 'isCurrentUser') ?? false,
    }))
    .sort((a, b) => a.rank - b.rank);
  return {
    optedIn: bool(record, 'optedIn', 'isOptedIn') ?? false,
    weekStartDate: str(record, 'weekStartDate', 'weekStart'),
    weekEndDate: str(record, 'weekEndDate', 'weekEnd'),
    tier: str(record, 'tier'),
    tierNameVi: str(record, 'tierNameVi'),
    tierNameEn: str(record, 'tierNameEn'),
    myRank: num(record, 'myRank', 'rank') ?? entries.find((entry) => entry.isMe)?.rank,
    myWeeklyXp:
      num(record, 'myWeeklyXp', 'weeklyXp') ??
      entries.find((entry) => entry.isMe)?.weeklyXp ??
      0,
    totalParticipants: num(record, 'totalParticipants', 'participantCount') ?? entries.length,
    promotionCount: num(record, 'promotionCount') ?? 5,
    entries,
  };
}

/** Tiến độ XP tuần tới ngưỡng hạng kế tiếp; đạt 1000+ là hạng cao nhất. */
export function tierProgress(weeklyXp: number): {
  currentThreshold: number;
  nextThreshold?: number;
  remainingXp: number;
  percent: number;
} {
  const nextThreshold = TIER_THRESHOLDS.find((threshold) => weeklyXp < threshold);
  if (nextThreshold == null) {
    return { currentThreshold: 1000, remainingXp: 0, percent: 100 };
  }
  const index = TIER_THRESHOLDS.indexOf(nextThreshold);
  const currentThreshold = index === 0 ? 0 : TIER_THRESHOLDS[index - 1]!;
  const span = nextThreshold - currentThreshold;
  return {
    currentThreshold,
    nextThreshold,
    remainingXp: nextThreshold - weeklyXp,
    percent: span > 0 ? ((weeklyXp - currentThreshold) / span) * 100 : 0,
  };
}

const GAME_TITLE_KEYS: Record<GameType, string> = {
  'daily-listening': 'dailyListening',
  'sentence-builder': 'sentenceBuilder',
  'word-match': 'wordMatch',
  'vocab-challenge': 'vocabChallenge',
  'grammar-battle': 'grammarBattle',
};

/** BattleDto.gameType là enum số 1–5; cũng nhận slug/tên enum nếu backend trả chuỗi. */
export function gameTypeSlug(value: unknown): GameType {
  if (typeof value === 'number' && value >= 1 && value <= GAME_TYPES.length) {
    return GAME_TYPES[value - 1]!;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase().replace(/[\s_]+/g, '-');
    const bySlug = GAME_TYPES.find((game) => game === normalized);
    if (bySlug) return bySlug;
    const pascal = normalized.replace(/-/g, '');
    const byName = GAME_TYPES.find((game) => game.replace(/-/g, '') === pascal);
    if (byName) return byName;
    const asNumber = Number(value);
    if (asNumber >= 1 && asNumber <= GAME_TYPES.length) return GAME_TYPES[asNumber - 1]!;
  }
  return 'grammar-battle';
}

/** Slug game → số enum GameType hiện có của backend (1–5). */
export function gameTypeValue(game: GameType): number {
  return GAME_TYPES.indexOf(game) + 1;
}

export interface IncomingBattle {
  id: string;
  challengerName?: string;
  challengerUserId?: string;
  gameType: GameType;
  inviteCode?: string;
  expiresAt?: string;
}

export function parseIncomingBattles(data: unknown): IncomingBattle[] {
  return asList(data)
    .map((item) => ({
      id: str(item, 'id', 'battleId') ?? idOf(item),
      challengerName: str(
        item,
        'challengerName',
        'challengerDisplayName',
        'fromUserName',
        'creatorName',
        'creatorDisplayName',
        'displayName',
        'opponentName',
      ),
      challengerUserId: str(item, 'challengerUserId', 'creatorUserId', 'fromUserId'),
      gameType: gameTypeSlug(item['gameType']),
      inviteCode: str(item, 'inviteCode', 'code'),
      expiresAt: str(item, 'expiresAt', 'expireAt'),
    }))
    .filter((battle) => battle.id !== '');
}

export interface FriendEntry {
  userId: string;
  displayName: string;
  /** FriendshipStatus: 1 Pending · 2 Accepted (hoặc chuỗi tương đương). */
  accepted: boolean;
  isIncomingRequest: boolean;
  totalStars?: number;
  level?: number;
}

export function parseFriends(data: unknown): FriendEntry[] {
  return asList(data)
    .map((item) => {
      const status = item['status'];
      return {
        userId: str(item, 'userId', 'friendUserId') ?? '',
        displayName: str(item, 'displayName', 'name', 'username') ?? '—',
        accepted: status === 2 || status === 'Accepted' || status === 'accepted',
        isIncomingRequest: bool(item, 'isIncomingRequest') ?? false,
        totalStars: num(item, 'totalStars', 'stars'),
        level: num(item, 'level'),
      };
    })
    .filter((friend) => friend.userId !== '');
}

/**
 * Nút "Thách đấu" cạnh một bạn bè: chọn game rồi POST battles/challenge.
 * Dùng ở league, bảng xếp hạng bạn bè và danh sách bạn bè (membership).
 */
export function ChallengeButton({
  friendUserId,
  friendName,
}: {
  friendUserId: string;
  friendName: string;
}) {
  const t = useTranslations('league');
  const tg = useTranslations('games');
  const [open, setOpen] = useState(false);
  const [sentGame, setSentGame] = useState<GameType | null>(null);
  const challenge = useMutation({
    mutationFn: (game: GameType) =>
      endpoints.challengeBattle({ friendUserId, gameType: gameTypeValue(game) }),
    onSuccess: (_data, game) => {
      setSentGame(game);
      setOpen(false);
    },
  });

  if (sentGame) {
    return (
      <Badge variant="mint" role="status" className="px-3 py-1.5">
        <Check className="size-3.5" aria-hidden />
        {t('challengeSent', { name: friendName, game: tg(GAME_TITLE_KEYS[sentGame]) })}
      </Badge>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-2">
      <Button
        size="sm"
        variant="coral"
        aria-expanded={open}
        aria-label={t('challengeAria', { name: friendName })}
        onClick={() => setOpen((value) => !value)}
      >
        <Swords aria-hidden /> {t('challenge')}
      </Button>
      {open ? (
        <span className="flex max-w-64 flex-wrap justify-end gap-1.5" role="group" aria-label={t('pickGame')}>
          {GAME_TYPES.map((game) => (
            <button
              key={game}
              type="button"
              disabled={challenge.isPending}
              onClick={() => challenge.mutate(game)}
              className="rounded-full border border-coral-400/50 bg-coral-500/15 px-3 py-1.5 text-xs font-extrabold text-coral-300 transition hover:bg-coral-500/30 disabled:opacity-50"
            >
              {tg(GAME_TITLE_KEYS[game])}
            </button>
          ))}
        </span>
      ) : null}
      {challenge.isError ? (
        <span role="alert" className="max-w-64 text-right text-xs font-semibold text-heart-400">
          {challenge.error instanceof Error ? challenge.error.message : t('challengeError')}
        </span>
      ) : null}
    </span>
  );
}

/** Lời thách đấu đến: Accept → vào trận theo flow game hiện có (/games/{game}). */
export function IncomingBattles() {
  const t = useTranslations('league');
  const tg = useTranslations('games');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['battles-incoming'],
    queryFn: endpoints.incomingBattles,
    retry: false,
  });
  const accept = useMutation({
    mutationFn: (battle: IncomingBattle) => endpoints.acceptBattle(battle.id),
    onSuccess: (data, battle) => {
      const record: ApiRecord = asRecord(data);
      const game = record['gameType'] != null ? gameTypeSlug(record['gameType']) : battle.gameType;
      void queryClient.invalidateQueries({ queryKey: ['battles-incoming'] });
      router.push(`/games/${game}`);
    },
  });
  const battles = parseIncomingBattles(query.data);

  return (
    <section aria-labelledby="incoming-battles-heading">
      <SectionTitle icon={Swords} tone="coral" id="incoming-battles-heading">
        {t('incomingTitle')}
      </SectionTitle>
      {query.isPending ? (
        <LoadingState rows={1} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : battles.length === 0 ? (
        <EmptyState message={t('incomingEmpty')} />
      ) : (
        <ul className="grid gap-2.5">
          {battles.map((battle) => (
            <li key={battle.id}>
              <Card className="border-coral-400/40 bg-gradient-to-r from-coral-500/15 via-night-900 to-night-900">
                <CardContent className="flex flex-wrap items-center gap-3 pt-4">
                  <Mascot variant="coral" mood="cheer" className="size-14 shrink-0" />
                  <div className="min-w-48 flex-1">
                    <p className="font-black">
                      {battle.challengerName
                        ? t('incomingFrom', { name: battle.challengerName })
                        : t('incomingAnonymous')}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-1.5 text-sm text-ink-300">
                      <Badge variant="coral">{tg(GAME_TITLE_KEYS[battle.gameType])}</Badge>
                      {battle.expiresAt ? (
                        <Badge>
                          {t('expiresAt', { date: formatDate(battle.expiresAt, locale, true) })}
                        </Badge>
                      ) : null}
                    </p>
                  </div>
                  <Button
                    variant="coral"
                    size="lg"
                    disabled={accept.isPending}
                    onClick={() => accept.mutate(battle)}
                  >
                    <Swords aria-hidden /> {t('acceptBattle')}
                  </Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {accept.isError ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-heart-400">
          {accept.error instanceof Error ? accept.error.message : t('acceptError')}
        </p>
      ) : null}
    </section>
  );
}

/** Danh sách bạn bè thật (gamification/friends) + nút thách đấu từng người. */
export function FriendsChallengeList() {
  const t = useTranslations('league');
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['friends'],
    queryFn: endpoints.friends,
    retry: false,
  });
  const friends = parseFriends(query.data);

  return (
    <section aria-labelledby="friends-challenge-heading">
      <SectionTitle icon={Users} tone="mint" id="friends-challenge-heading">
        {t('friendsTitle')}
      </SectionTitle>
      {query.isPending ? (
        <LoadingState rows={1} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : friends.length === 0 ? (
        <EmptyState message={t('friendsEmpty')} />
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {friends.map((friend) => (
            <li key={friend.userId}>
              <Card>
                <CardContent className="flex items-center gap-3 pt-4">
                  <Mascot variant="mint" mood="happy" className="size-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">{friend.displayName}</p>
                    <p className="mt-0.5 flex flex-wrap gap-1.5">
                      {friend.level != null ? (
                        <Badge variant="brand">
                          {t('friendLevel', { level: formatNumber(friend.level, locale) })}
                        </Badge>
                      ) : null}
                      {friend.totalStars != null ? (
                        <Badge variant="star">
                          {t('friendStars', { count: formatNumber(friend.totalStars, locale) })}
                        </Badge>
                      ) : null}
                      {!friend.accepted ? (
                        <Badge variant="heart">
                          {friend.isIncomingRequest ? t('friendPendingIncoming') : t('friendPending')}
                        </Badge>
                      ) : null}
                    </p>
                  </div>
                  {friend.accepted ? (
                    <ChallengeButton friendUserId={friend.userId} friendName={friend.displayName} />
                  ) : null}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LeagueHero({ league }: { league: LeagueMe }) {
  const t = useTranslations('league');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['league-me'] });
  const optIn = useMutation({ mutationFn: endpoints.leagueOptIn, onSuccess: invalidate });
  const optOut = useMutation({
    mutationFn: endpoints.leagueOptOut,
    onSuccess: () => {
      setConfirmingLeave(false);
      invalidate();
    },
  });
  const progress = tierProgress(league.myWeeklyXp);
  const tierName =
    (locale === 'en' ? league.tierNameEn ?? league.tierNameVi : league.tierNameVi ?? league.tierNameEn) ??
    (league.tier ? t('tierFallback', { tier: league.tier }) : t('tierUnknown'));
  const busy = optIn.isPending || optOut.isPending;

  return (
    <Card className="relative overflow-hidden border-star-400/50 bg-gradient-to-br from-star-400/25 via-night-900 to-brand-500/15">
      <span aria-hidden className="pointer-events-none absolute -top-20 right-10 size-64 rounded-full bg-star-400/20 blur-3xl" />
      <CardContent className="relative grid gap-5 pt-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="relative mx-auto sm:mx-0">
          <Mascot variant="gold" mood={league.optedIn ? 'cheer' : 'happy'} className="ec-bob size-32" />
          <span className="absolute -right-3 -top-3 grid size-11 place-items-center rounded-full bg-gradient-to-b from-amber-300 to-amber-600 text-white shadow-[0_5px_0_#92400e]">
            <Trophy className="size-5" aria-hidden />
          </span>
        </div>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-star-300">
            {t('heroEyebrow')}
            {!league.optedIn ? <Badge variant="brand">{t('previewBadge')}</Badge> : null}
          </p>
          <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{tierName}</h2>
          {league.weekStartDate || league.weekEndDate ? (
            <p className="mt-1 flex items-center gap-1.5 font-semibold text-ink-300">
              <CalendarDays className="size-4" aria-hidden />
              {t('weekRange', {
                from: formatDate(league.weekStartDate, locale),
                to: formatDate(league.weekEndDate, locale),
              })}
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-night-600 bg-night-950/50 px-2 py-3">
              <p className="text-2xl font-black text-star-300">
                {league.myRank != null ? `#${formatNumber(league.myRank, locale)}` : '—'}
              </p>
              <p className="text-[0.65rem] font-extrabold uppercase tracking-wider text-ink-400">{t('myRank')}</p>
            </div>
            <div className="rounded-2xl border border-night-600 bg-night-950/50 px-2 py-3">
              <p className="flex items-center justify-center gap-1 text-2xl font-black text-brand-300">
                <Zap className="size-5" fill="currentColor" aria-hidden />
                {formatNumber(league.myWeeklyXp, locale)}
              </p>
              <p className="text-[0.65rem] font-extrabold uppercase tracking-wider text-ink-400">{t('myWeeklyXp')}</p>
            </div>
            <div className="rounded-2xl border border-night-600 bg-night-950/50 px-2 py-3">
              <p className="text-2xl font-black text-mint-300">
                {formatNumber(league.totalParticipants, locale)}
              </p>
              <p className="text-[0.65rem] font-extrabold uppercase tracking-wider text-ink-400">{t('participants')}</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink-200">
                <Sparkles className="size-4 text-star-300" aria-hidden />
                {progress.nextThreshold != null
                  ? t('xpToNextTier', { count: formatNumber(progress.remainingXp, locale) })
                  : t('topTierReached')}
              </span>
              {progress.nextThreshold != null ? (
                <span className="text-ink-400">
                  {formatNumber(league.myWeeklyXp, locale)} / {formatNumber(progress.nextThreshold, locale)} XP
                </span>
              ) : null}
            </div>
            <Progress
              value={progress.percent}
              label={t('tierProgressLabel')}
              barClassName="bg-[linear-gradient(90deg,#f59e0b,#fcd34d)]"
            />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!league.optedIn ? (
              <Button size="xl" variant="star" disabled={busy} onClick={() => optIn.mutate()}>
                <Trophy aria-hidden /> {t('joinLeague')}
              </Button>
            ) : confirmingLeave ? (
              <>
                <span className="font-bold text-ink-200">{t('leaveConfirm')}</span>
                <Button variant="danger" disabled={busy} onClick={() => optOut.mutate()}>
                  <LogOut aria-hidden /> {t('leaveLeague')}
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setConfirmingLeave(false)}>
                  {t('keepPlaying')}
                </Button>
              </>
            ) : (
              <Button variant="outline" disabled={busy} onClick={() => setConfirmingLeave(true)}>
                <LogOut aria-hidden /> {t('leaveLeague')}
              </Button>
            )}
            {!league.optedIn ? (
              <p className="max-w-md text-sm leading-relaxed text-ink-300">{t('joinHint')}</p>
            ) : null}
          </div>
          {optIn.isError || optOut.isError ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-heart-400">
              {(optIn.error ?? optOut.error) instanceof Error
                ? ((optIn.error ?? optOut.error) as Error).message
                : t('optError')}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function LeagueBoard({ league }: { league: LeagueMe }) {
  const t = useTranslations('league');
  const locale = useLocale();
  const { entries, promotionCount } = league;
  const podium = entries.slice(0, 3);

  return (
    <section aria-labelledby="league-board-heading">
      <SectionTitle icon={Trophy} tone="gold" id="league-board-heading">
        {t('boardTitle')}
      </SectionTitle>
      {!league.optedIn ? (
        <p className="mb-4 rounded-2xl border border-brand-400/40 bg-brand-500/10 px-4 py-3 font-semibold text-brand-200">
          {t('previewNote')}
        </p>
      ) : null}
      {entries.length === 0 ? (
        <EmptyState message={t('boardEmpty')} />
      ) : (
        <>
          {podium.length >= 3 ? (
            <div className="mb-5 grid grid-cols-3 items-end gap-2 sm:gap-3" aria-label={t('podium')}>
              {[podium[1]!, podium[0]!, podium[2]!].map((entry) => (
                <div
                  key={entry.userId || entry.rank}
                  className={cn(
                    'relative flex flex-col items-center rounded-t-[1.75rem] border px-2 pb-4 pt-5 text-center',
                    entry.rank === 1
                      ? 'border-star-400/60 bg-gradient-to-b from-star-400/30 to-night-900 shadow-[0_18px_44px_rgb(245_158_11/0.25)]'
                      : 'border-night-600 bg-gradient-to-b from-night-800 to-night-900',
                    entry.isMe && 'ring-2 ring-brand-400',
                  )}
                  style={{ minHeight: entry.rank === 1 ? '11rem' : entry.rank === 2 ? '9rem' : '8rem' }}
                >
                  {entry.rank === 1 ? (
                    <Crown className="ec-bob absolute -top-5 size-9 text-star-400" fill="currentColor" aria-hidden />
                  ) : (
                    <Medal className="absolute -top-4 size-7 text-ink-300" aria-hidden />
                  )}
                  <Mascot
                    variant={entry.rank === 1 ? 'gold' : entry.rank === 2 ? 'aqua' : 'coral'}
                    mood={entry.rank === 1 ? 'cheer' : 'happy'}
                    className={entry.rank === 1 ? 'size-20' : 'size-14'}
                  />
                  <p className="mt-1 w-full truncate font-black">
                    {entry.displayName}
                    {entry.isMe ? <span className="text-brand-300"> · {t('you')}</span> : null}
                  </p>
                  <p className="text-2xl font-black text-star-300">{entry.rank}</p>
                  <Badge variant="star">
                    {formatNumber(entry.weeklyXp, locale)} XP
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}
          <p className="mb-3 flex items-center gap-2 rounded-2xl border border-mint-400/40 bg-mint-500/10 px-4 py-2.5 font-bold text-mint-200">
            <ArrowUpCircle className="size-5 shrink-0" aria-hidden />
            {t('promotionZone', { count: formatNumber(promotionCount, locale) })}
          </p>
          <ol className="grid gap-2.5">
            {entries.map((entry) => {
              const inPromotion = entry.rank <= promotionCount;
              return (
                <li key={entry.userId || entry.rank}>
                  <Card
                    className={cn(
                      inPromotion && 'border-mint-400/50 bg-gradient-to-r from-mint-500/10 to-night-900',
                      entry.isMe && 'border-brand-400/70 ring-2 ring-brand-400/60',
                    )}
                  >
                    <CardContent className="flex flex-wrap items-center gap-3 pt-4">
                      <span
                        className={cn(
                          'grid size-10 shrink-0 place-items-center rounded-full font-black',
                          entry.rank === 1
                            ? 'bg-star-400 text-night-950'
                            : entry.rank <= 3
                              ? 'bg-star-400/25 text-star-300'
                              : inPromotion
                                ? 'bg-mint-500/25 text-mint-200'
                                : 'bg-night-700 text-ink-300',
                        )}
                      >
                        {entry.rank}
                      </span>
                      <div className="min-w-40 flex-1">
                        <p className="truncate font-extrabold">
                          {entry.displayName}
                          {entry.isMe ? <Badge variant="brand" className="ml-2">{t('you')}</Badge> : null}
                        </p>
                        {inPromotion ? (
                          <Badge variant="mint" className="mt-1">
                            <ArrowUpCircle className="size-3.5" aria-hidden /> {t('promotionBadge')}
                          </Badge>
                        ) : null}
                      </div>
                      <Badge variant="star" className="px-3 py-1.5 text-sm">
                        <Zap className="size-3.5" fill="currentColor" aria-hidden />
                        {formatNumber(entry.weeklyXp, locale)} XP
                      </Badge>
                      {!entry.isMe && entry.userId ? (
                        <ChallengeButton friendUserId={entry.userId} friendName={entry.displayName} />
                      ) : null}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

/** League tuần opt-in (B13): hero hạng/XP, podium + bảng xếp hạng, thách đấu bạn bè. */
export function LeagueFeature() {
  const t = useTranslations('league');
  const query = useQuery({
    queryKey: ['league-me'],
    queryFn: endpoints.leagueMe,
    retry: false,
  });
  const league = parseLeague(query.data);

  return (
    <div className="grid gap-10">
      <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Trophy} tone="gold" />
      {query.isPending ? (
        <LoadingState rows={3} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <LeagueHero league={league} />
          <LeagueBoard league={league} />
          <IncomingBattles />
          <FriendsChallengeList />
        </>
      )}
    </div>
  );
}
