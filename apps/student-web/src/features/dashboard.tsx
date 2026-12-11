'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Flame,
  Gamepad2,
  Gem,
  Heart,
  Map,
  NotebookPen,
  PawPrint,
  Play,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/query-state';
import { Mascot, petVariant } from '@/components/gamification/mascot';
import { IconTile, SectionTitle, StatCard, XpRing } from '@/components/gamification/widgets';
import { GAME_META } from '@/features/games';
import { RenewalsSection } from '@/features/renewals';
import { endpoints, GAME_TYPES } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  bool,
  chapterState,
  idOf,
  list,
  localStr,
  localTitle,
  num,
  str,
  type ApiRecord,
} from '@/lib/api/types';
import { formatDate, formatNumber, cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth/session';

/** Tìm chương đang học/tiếp theo từ learning/path để CTA "Tiếp tục học". */
function findContinueChapter(pathData: unknown): {
  chapter: ApiRecord;
  stage: ApiRecord;
  unit?: ApiRecord;
} | null {
  const root = asRecord(pathData);
  let stages = list(root, 'stages', 'courseStages', 'levels');
  if (stages.length === 0) stages = asList(pathData);
  let firstOpen: { chapter: ApiRecord; stage: ApiRecord; unit?: ApiRecord } | null = null;
  for (const stage of stages) {
    const units = list(stage, 'units');
    const groups = units.length > 0
      ? units.map((unit) => ({ unit, chapters: list(unit, 'chapters', 'lessons') }))
      : [{ unit: undefined, chapters: list(stage, 'chapters', 'lessons') }];
    for (const group of groups) {
      for (const chapter of group.chapters) {
        const state = chapterState(chapter);
        if (state === 'inProgress') return { chapter, stage, unit: group.unit };
        if (!firstOpen && state === 'open') {
          firstOpen = { chapter, stage, unit: group.unit };
        }
      }
    }
  }
  return firstOpen;
}

/**
 * Trung tâm học tập: chào + thú cưng + mục tiêu ngày (XP ring), CTA tiếp tục
 * học tới chương thật, lộ trình hôm nay, nhiệm vụ gợi ý (weakness/suggestedTasks),
 * streak/tim/sao/linh thạch, 5 games, sổ câu sai đến hạn, đấu bạn bè,
 * nhóm gia đình, thành tựu, buổi học sắp tới, điểm danh.
 */
export function DashboardFeature() {
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const tg = useTranslations('games');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.session?.user);

  const dashboard = useQuery({ queryKey: ['dashboard-student'], queryFn: endpoints.studentDashboard, retry: false });
  const profile = useQuery({ queryKey: ['gamification-profile'], queryFn: endpoints.gamificationProfile, retry: false });
  const path = useQuery({ queryKey: ['learning-path'], queryFn: endpoints.learningPath, retry: false });
  const achievements = useQuery({ queryKey: ['achievements'], queryFn: endpoints.achievements, retry: false });
  const weakness = useQuery({ queryKey: ['weakness'], queryFn: endpoints.weakness, retry: false });
  const challenge = useQuery({ queryKey: ['daily-challenge'], queryFn: endpoints.dailyChallenge, retry: false });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
    void queryClient.invalidateQueries({ queryKey: ['achievements'] });
  };
  const checkIn = useMutation({ mutationFn: endpoints.checkIn, onSuccess: invalidate });
  const feedPet = useMutation({ mutationFn: endpoints.feedPet, onSuccess: invalidate });
  const claim = useMutation({
    mutationFn: endpoints.claimDailyChallenge,
    onSuccess: () => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ['daily-challenge'] });
    },
  });

  if (profile.isPending && dashboard.isPending) return <LoadingState rows={3} />;
  if (profile.isError && dashboard.isError) {
    return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;
  }

  const game = asRecord(profile.data);
  const dash = asRecord(dashboard.data);
  const pet = asRecord(game['activePet'] ?? game['pet'] ?? dash['pet']);
  const displayName =
    user?.name ?? str(game, 'displayName') ?? str(asRecord(dash['myStudent']), 'fullName', 'name') ?? user?.username ?? '';
  const level = num(game, 'level', 'currentLevel');
  const levelName = localStr(game, locale, 'levelName') ?? str(game, 'rankName');
  const xp = num(game, 'experiencePoints', 'xp');
  const totalStars = num(game, 'totalStars', 'stars') ?? 0;
  const nextLevelStars = num(game, 'nextLevelRequiredStars');
  const xpPercent =
    num(game, 'xpProgressPercent', 'levelProgressPercent') ??
    (nextLevelStars && nextLevelStars > 0
      ? Math.min(100, (totalStars / nextLevelStars) * 100)
      : xp != null
        ? xp % 100
        : 0);
  const checkedIn = bool(game, 'checkedInToday') ?? bool(dash, 'checkedInToday') ?? false;
  const wrongDue =
    num(game, 'wrongAnswersDue') ?? num(asRecord(weakness.data), 'wrongAnswersDue') ?? 0;
  const suggested = list(asRecord(weakness.data), 'suggestedTasks', 'tasks');
  const missions =
    suggested.length > 0 ? suggested : list(dash, 'missions', 'dailyMissions', 'tasks', 'quests');
  const achievementItems = asList(achievements.data);
  const unlockedCount = achievementItems.filter((item) =>
    bool(item, 'isUnlocked', 'unlocked', 'earned'),
  ).length;
  const continueTarget = findContinueChapter(path.data);
  const upcoming = list(dash, 'upcomingSessions', 'sessions');
  const nextSession = upcoming[0];
  const challengeData = asRecord(challenge.data);
  const challengeTarget = num(challengeData, 'targetCorrectCount', 'target') ?? 0;
  const challengeCurrent = num(challengeData, 'correctCount', 'current') ?? 0;
  const challengeDone = bool(challengeData, 'isCompleted', 'completed') ?? false;
  const challengeClaimed = bool(challengeData, 'isRewardClaimed', 'claimed') ?? false;
  const petName =
    str(pet, 'nickname') ?? localStr(pet, locale, 'name') ?? t('petTitle');
  const intimacy = num(pet, 'intimacy', 'happiness', 'hunger', 'energy');

  const taskHref = (mission: ApiRecord): string => {
    const kind = (str(mission, 'kind', 'type') ?? '').toLowerCase();
    const ref = str(mission, 'referenceId', 'refId');
    if (kind.includes('chapter') && ref) return `/learn/${ref}`;
    if (kind.includes('game')) return ref ? `/games/${ref}` : '/games';
    if (kind.includes('wrong')) return '/wrong-answers';
    if (kind.includes('srs')) return '/srs';
    return '/path';
  };

  return (
    <div className="grid gap-7">
      {/* ===== Hero: chào + pet + mục tiêu ngày + CTA ===== */}
      <section className="ec-rise relative overflow-hidden rounded-[2rem] border border-brand-400/30 bg-gradient-to-br from-brand-500/25 via-night-900 to-gem-500/15 shadow-[var(--shadow-pop)]">
        <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand-400/25 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-mint-500/20 blur-3xl" />
        <div className="relative grid items-center gap-5 p-5 sm:p-7 lg:grid-cols-[1.5fr_auto_auto]">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-brand-300">
              <Sparkles className="size-4" aria-hidden /> {tc('learningCenter')}
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              {displayName ? `${t('hello')}, ${displayName}!` : t('title')}
            </h1>
            <p className="mt-2 max-w-xl leading-relaxed text-ink-300">{t('goalDesc')}</p>

            {continueTarget ? (
              <div className="mt-5 rounded-3xl border border-white/10 bg-night-950/50 p-4 backdrop-blur">
                <p className="text-xs font-black uppercase tracking-wider text-mint-300">
                  {tc('continuePath')} · {localTitle(continueTarget.stage, locale)}
                  {continueTarget.unit ? ` · ${localTitle(continueTarget.unit, locale)}` : ''}
                </p>
                <p className="mt-1 truncate text-xl font-black">
                  {localTitle(continueTarget.chapter, locale)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold text-ink-300">
                  {num(continueTarget.chapter, 'questionCount') != null ? (
                    <Badge variant="brand">
                      <BookOpen className="size-3.5" aria-hidden />
                      {num(continueTarget.chapter, 'questionCount')}
                    </Badge>
                  ) : null}
                  {num(continueTarget.chapter, 'rewardSpiritStones') != null ? (
                    <Badge variant="gem">
                      <Gem className="size-3.5" aria-hidden />+
                      {num(continueTarget.chapter, 'rewardSpiritStones')} {tc('gems')}
                    </Badge>
                  ) : null}
                  <Badge variant="star">
                    <Star className="size-3.5" fill="currentColor" aria-hidden />
                    {num(continueTarget.chapter, 'bestStars') ?? 0}/3
                  </Badge>
                </div>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild size="xl" variant="mint" className="min-w-60 flex-1 sm:flex-none">
                <Link
                  href={
                    continueTarget && idOf(continueTarget.chapter)
                      ? `/learn/${idOf(continueTarget.chapter)}`
                      : '/path'
                  }
                >
                  <Play fill="currentColor" aria-hidden /> {t('continueLearning')}
                </Link>
              </Button>
              <Button
                size="xl"
                variant={checkedIn || checkIn.isSuccess ? 'secondary' : 'star'}
                disabled={checkedIn || checkIn.isPending || checkIn.isSuccess}
                onClick={() => checkIn.mutate()}
              >
                <CalendarCheck2 aria-hidden />
                {checkedIn || checkIn.isSuccess ? t('checkedIn') : t('checkIn')}
              </Button>
            </div>
            {!checkedIn && !checkIn.isSuccess ? (
              <p className="mt-2 text-sm font-semibold text-star-300">{t('checkInReward')}</p>
            ) : null}
          </div>

          {/* XP ring + cấp */}
          <div className="flex flex-col items-center gap-2 justify-self-center">
            <XpRing percent={xpPercent} size={132} label={tc('dailyGoal')}>
              <div>
                <p className="text-3xl font-black leading-none">{Math.round(xpPercent)}%</p>
                <p className="mt-1 text-[0.65rem] font-black uppercase tracking-wider text-ink-400">
                  {tc('dailyGoal')}
                </p>
              </div>
            </XpRing>
            <p className="text-center font-extrabold">
              {tc('level')} {level ?? '—'}
              {levelName ? <span className="text-brand-300"> · {levelName}</span> : null}
            </p>
            {xp != null ? (
              <Badge variant="gem">
                <Zap className="size-3.5" aria-hidden /> {formatNumber(xp, locale)} {tc('xp')}
              </Badge>
            ) : null}
            {nextLevelStars != null && nextLevelStars > totalStars ? (
              <p className="max-w-44 text-center text-xs font-semibold text-ink-400">
                {t('levelProgress', { count: nextLevelStars - totalStars })}
              </p>
            ) : null}
          </div>

          {/* Thú cưng */}
          <div className="flex flex-col items-center gap-2 justify-self-center rounded-3xl border border-white/10 bg-night-950/45 px-5 py-4 backdrop-blur">
            <Mascot
              variant={petVariant(str(pet, 'code', 'species', 'type') ?? petName)}
              mood="happy"
              className="ec-bob size-28"
              title={petName}
            />
            <p className="flex items-center gap-1.5 font-black">
              <PawPrint className="size-4 text-gem-300" aria-hidden /> {petName}
              {num(pet, 'petLevel', 'level') != null ? (
                <Badge variant="gem">
                  {tc('level')} {num(pet, 'petLevel', 'level')}
                </Badge>
              ) : null}
            </p>
            {intimacy != null ? (
              <div className="w-40">
                <p className="mb-1 flex justify-between text-xs font-extrabold text-ink-400">
                  <span>{tc('intimacy')}</span>
                  <span>{Math.round(intimacy)}</span>
                </p>
                <Progress
                  value={Math.min(100, intimacy)}
                  barClassName="bg-[linear-gradient(90deg,#ec4899,#a78bfa)]"
                  label={tc('intimacy')}
                />
              </div>
            ) : (
              <p className="max-w-44 text-center text-xs font-semibold text-ink-400">
                {t('petHungry')}
              </p>
            )}
            <Button
              variant="secondary"
              disabled={feedPet.isPending}
              onClick={() => feedPet.mutate()}
            >
              <Heart className="text-heart-400" fill="currentColor" aria-hidden /> {t('feedPet')}
            </Button>
          </div>
        </div>
      </section>

      <RenewalsSection variant="compact" />

      {/* ===== Chỉ số ===== */}
      <section aria-label={tc('score')} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          icon={Flame}
          tone="coral"
          label={tc('streak')}
          value={formatNumber(num(game, 'currentStreak', 'streakDays', 'streak'), locale)}
          suffix={tc('days')}
          hint={
            num(game, 'longestStreak') != null
              ? t('streakLongest', { count: num(game, 'longestStreak') ?? 0 })
              : undefined
          }
        />
        <StatCard
          icon={Heart}
          tone="rose"
          label={tc('hearts')}
          value={
            bool(game, 'unlimitedHearts')
              ? '∞'
              : formatNumber(num(game, 'hearts', 'heartCount'), locale)
          }
          suffix={
            !bool(game, 'unlimitedHearts') && num(game, 'maxHearts') != null
              ? `/ ${num(game, 'maxHearts')}`
              : undefined
          }
        />
        <StatCard
          icon={Star}
          tone="gold"
          label={tc('stars')}
          value={formatNumber(totalStars, locale)}
        />
        <StatCard
          icon={Gem}
          tone="violet"
          label={tc('gems')}
          value={formatNumber(num(game, 'spiritStones', 'gems', 'crystals'), locale)}
        />
      </section>

      {/* ===== Nhiệm vụ + thử thách ngày + buổi học ===== */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="missions-heading">
          <SectionTitle icon={Target} tone="mint" id="missions-heading">
            {t('missionsTitle')}
          </SectionTitle>
          {missions.length === 0 ? (
            <EmptyState
              message={t('missionsEmpty')}
              action={
                <Button asChild>
                  <Link href="/path">
                    <Map aria-hidden /> {t('continueLearning')}
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className="grid gap-3">
              {missions.slice(0, 5).map((mission, index) => {
                const done =
                  bool(mission, 'isCompleted', 'completed', 'done') ??
                  (num(mission, 'progressPercent', 'progress') ?? 0) >= 100;
                const progress = num(mission, 'progressPercent', 'progress');
                return (
                  <li key={String(mission['id'] ?? index)}>
                    <Link
                      href={taskHref(mission)}
                      className={cn(
                        'flex items-center gap-3.5 rounded-[var(--radius-card)] border border-night-700/80 bg-gradient-to-b from-night-850 to-night-900 p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5 hover:border-mint-400/50',
                        done && 'opacity-70',
                      )}
                    >
                      <IconTile
                        icon={done ? CalendarCheck2 : Target}
                        tone={done ? 'mint' : 'sky'}
                        className="size-11"
                        iconClassName="size-5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-extrabold', done && 'line-through')}>
                          {localTitle(mission, locale)}
                        </p>
                        {str(mission, 'description') ? (
                          <p className="truncate text-sm text-ink-400">
                            {str(mission, 'description')}
                          </p>
                        ) : null}
                        {progress != null ? (
                          <Progress className="mt-2" value={progress} label={localTitle(mission, locale)} />
                        ) : null}
                      </div>
                      {done ? (
                        <Badge variant="mint">{tc('done')}</Badge>
                      ) : (
                        <ArrowRight className="size-5 shrink-0 text-ink-400" aria-hidden />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="grid content-start gap-6">
          {challengeTarget > 0 ? (
            <section aria-labelledby="challenge-heading">
              <SectionTitle icon={Trophy} tone="gold" id="challenge-heading">
                {tc('dailyChallenge')}
              </SectionTitle>
              <Card className="border-star-400/40 bg-gradient-to-r from-star-400/15 to-night-900">
                <CardContent className="grid gap-3 pt-5">
                  <p className="text-lg font-black">
                    {localStr(challengeData, locale, 'title') ?? tc('dailyChallenge')}
                  </p>
                  <div className="flex items-center gap-3">
                    <Progress
                      className="flex-1"
                      barClassName="bg-[linear-gradient(90deg,#f59e0b,#fcd34d)]"
                      value={(challengeCurrent / challengeTarget) * 100}
                      label={tc('dailyChallenge')}
                    />
                    <span className="font-extrabold tabular-nums">
                      {challengeCurrent}/{challengeTarget}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {num(challengeData, 'rewardSpiritStones') != null ? (
                      <Badge variant="gem">
                        +{num(challengeData, 'rewardSpiritStones')} {tc('gems')}
                      </Badge>
                    ) : null}
                    {challengeDone && !challengeClaimed ? (
                      <Button variant="star" disabled={claim.isPending} onClick={() => claim.mutate()}>
                        <Trophy aria-hidden /> {tc('claim')}
                      </Button>
                    ) : challengeClaimed ? (
                      <Badge variant="mint">{tc('claimed')}</Badge>
                    ) : (
                      <Button asChild variant="secondary">
                        <Link href="/games">
                          <Gamepad2 aria-hidden /> {tg('play')}
                        </Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </section>
          ) : null}

          <section aria-labelledby="session-heading">
            <SectionTitle icon={CalendarDays} tone="sky" id="session-heading">
              {tc('upcomingSession')}
            </SectionTitle>
            {nextSession ? (
              <Card>
                <CardContent className="flex items-center gap-4 pt-5">
                  <IconTile icon={CalendarDays} tone="sky" className="size-12" iconClassName="size-6" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">
                      {str(nextSession, 'className', 'courseName', 'title', 'name') ?? tc('upcomingSession')}
                    </p>
                    <p className="text-sm font-semibold text-ink-400">
                      {formatDate(
                        str(nextSession, 'startTime', 'startsAt', 'date', 'sessionDate'),
                        locale,
                        true,
                      )}
                      {str(nextSession, 'roomName', 'room')
                        ? ` · ${str(nextSession, 'roomName', 'room')}`
                        : ''}
                    </p>
                  </div>
                  <Button asChild variant="secondary">
                    <Link href="/schedule">{tc('viewAll')}</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <EmptyState message={tc('noUpcoming')} />
            )}
          </section>
        </div>
      </div>

      {/* ===== 5 games lối tắt ===== */}
      <section aria-labelledby="games-heading">
        <SectionTitle
          icon={Gamepad2}
          tone="coral"
          id="games-heading"
          action={
            <Button asChild variant="ghost">
              <Link href="/games">
                {tc('viewAll')} <ArrowRight aria-hidden />
              </Link>
            </Button>
          }
        >
          {tc('quickPlay')}
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {GAME_TYPES.map((gameType) => {
            const meta = GAME_META[gameType];
            return (
              <Link
                key={gameType}
                href={`/games/${gameType}`}
                className={cn(
                  'group relative overflow-hidden rounded-[var(--radius-card)] border bg-gradient-to-b p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-1',
                  meta.gradient,
                )}
              >
                <IconTile icon={meta.icon} tone={meta.tone} className="size-12 !rounded-2xl" iconClassName="size-6" />
                <p className="mt-3 font-black leading-snug">{tg(meta.titleKey)}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-300">
                  {tg(meta.descKey)}
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-black text-brand-300">
                  <Play className="size-4" fill="currentColor" aria-hidden /> {tg('play')}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ===== Sổ sai / đấu bạn bè / gia đình ===== */}
      <section aria-label={tc('score')} className="grid gap-3 md:grid-cols-3">
        <Link
          href="/wrong-answers"
          className="group relative overflow-hidden rounded-[var(--radius-card)] border border-heart-400/40 bg-gradient-to-b from-heart-500/20 to-night-900 p-5 shadow-[var(--shadow-pop)] transition hover:-translate-y-1"
        >
          <Mascot variant="rose" mood="think" className="absolute -bottom-4 -right-3 size-24 transition group-hover:-translate-y-1" />
          <IconTile icon={NotebookPen} tone="rose" className="size-12" iconClassName="size-6" />
          <p className="mt-3 max-w-[75%] text-lg font-black">{tc('wrongDue')}</p>
          <p className="mt-1 max-w-[72%] text-sm text-ink-300">
            {t('wrongDueDesc', { count: wrongDue })}
          </p>
          {wrongDue > 0 ? (
            <Badge variant="heart" className="mt-3">
              <Flame className="size-3.5" aria-hidden /> {wrongDue}
            </Badge>
          ) : null}
        </Link>
        <Link
          href="/membership"
          className="group relative overflow-hidden rounded-[var(--radius-card)] border border-coral-400/40 bg-gradient-to-b from-coral-500/20 to-night-900 p-5 shadow-[var(--shadow-pop)] transition hover:-translate-y-1"
        >
          <Mascot variant="coral" mood="cheer" className="absolute -bottom-4 -right-3 size-24 transition group-hover:-translate-y-1" />
          <IconTile icon={Swords} tone="coral" className="size-12" iconClassName="size-6" />
          <p className="mt-3 max-w-[75%] text-lg font-black">{tc('battle')}</p>
          <p className="mt-1 max-w-[72%] text-sm text-ink-300">{t('battleDesc')}</p>
        </Link>
        <Link
          href="/membership"
          className="group relative overflow-hidden rounded-[var(--radius-card)] border border-mint-400/40 bg-gradient-to-b from-mint-500/20 to-night-900 p-5 shadow-[var(--shadow-pop)] transition hover:-translate-y-1"
        >
          <Mascot variant="mint" mood="happy" className="absolute -bottom-4 -right-3 size-24 transition group-hover:-translate-y-1" />
          <IconTile icon={Users} tone="mint" className="size-12" iconClassName="size-6" />
          <p className="mt-3 max-w-[75%] text-lg font-black">{tc('family')}</p>
          <p className="mt-1 max-w-[72%] text-sm text-ink-300">{t('familyDesc')}</p>
        </Link>
      </section>

      {/* ===== Thành tựu ===== */}
      <section aria-labelledby="achievements-heading">
        <SectionTitle
          icon={Trophy}
          tone="gold"
          id="achievements-heading"
          action={
            achievementItems.length > 0 ? (
              <Badge variant="star">
                {t('achievementsProgress', {
                  unlocked: unlockedCount,
                  total: achievementItems.length,
                })}
              </Badge>
            ) : undefined
          }
        >
          {t('achievementsTitle')}
        </SectionTitle>
        {achievementItems.length === 0 ? (
          <EmptyState message={t('achievementsEmpty')} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievementItems.slice(0, 6).map((item, index) => {
              const unlocked = bool(item, 'isUnlocked', 'unlocked', 'earned') ?? false;
              const progress = num(item, 'progress') ?? 0;
              const target = num(item, 'targetValue', 'target') ?? 0;
              return (
                <li
                  key={String(item['id'] ?? index)}
                  className={cn(
                    'flex items-start gap-3.5 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-pop)]',
                    unlocked
                      ? 'border-star-400/50 bg-gradient-to-b from-star-400/15 to-night-900'
                      : 'border-night-700/80 bg-gradient-to-b from-night-850 to-night-900 opacity-80',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-12 shrink-0 place-items-center rounded-2xl text-white',
                      unlocked
                        ? 'bg-gradient-to-br from-amber-300 to-amber-600 shadow-[0_6px_18px_rgb(245_158_11/0.45)]'
                        : 'bg-night-700 text-ink-400',
                    )}
                  >
                    <Trophy className="size-6" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{localTitle(item, locale)}</p>
                    {localStr(item, locale, 'description') ? (
                      <p className="line-clamp-2 text-sm text-ink-400">
                        {localStr(item, locale, 'description')}
                      </p>
                    ) : null}
                    {target > 0 ? (
                      <div className="mt-2 flex items-center gap-2">
                        <Progress
                          className="flex-1"
                          barClassName="bg-[linear-gradient(90deg,#f59e0b,#fcd34d)]"
                          value={Math.min(100, (progress / target) * 100)}
                          label={localTitle(item, locale)}
                        />
                        <span className="text-xs font-extrabold tabular-nums text-ink-400">
                          {progress}/{target}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Button asChild variant="outline" className="justify-self-start">
        <Link href="/parent">
          <Users aria-hidden /> {t('parentCta')}
        </Link>
      </Button>
    </div>
  );
}
