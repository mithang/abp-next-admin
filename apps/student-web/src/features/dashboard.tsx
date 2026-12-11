'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  CalendarCheck2,
  Flame,
  Gamepad2,
  Gem,
  Heart,
  Languages,
  Map,
  PawPrint,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, bool, list, num, str, titleOf } from '@/lib/api/types';
import { useAuthStore } from '@/lib/auth/session';
import { formatNumber } from '@/lib/utils';

export function DashboardFeature() {
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.session?.user);

  const dashboard = useQuery({ queryKey: ['dashboard-student'], queryFn: endpoints.studentDashboard });
  const profile = useQuery({
    queryKey: ['gamification-profile'],
    queryFn: endpoints.gamificationProfile,
  });
  const achievements = useQuery({ queryKey: ['achievements'], queryFn: endpoints.achievements });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
  };
  const checkIn = useMutation({ mutationFn: endpoints.checkIn, onSuccess: invalidate });
  const feedPet = useMutation({ mutationFn: endpoints.feedPet, onSuccess: invalidate });

  if (dashboard.isPending && profile.isPending) return <LoadingState />;
  if (dashboard.isError && profile.isError) {
    return (
      <>
        <PageHeader title={t('title')} />
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      </>
    );
  }

  const dash = asRecord(dashboard.data);
  const game = { ...asRecord(asRecord(dash['gamification'])), ...asRecord(profile.data) };
  const missions = list(dash, 'missions', 'dailyMissions', 'tasks', 'quests');
  const pet = asRecord(game['pet'] ?? dash['pet']);
  const achievementItems = asList(achievements.data);
  const displayName =
    user?.name ?? str(dash, 'studentName', 'name', 'fullName') ?? user?.username ?? '';
  const level = num(game, 'level', 'currentLevel', 'capBac');
  const levelName = str(game, 'levelName', 'rankName', 'title');
  const xpProgress = num(game, 'xpProgressPercent', 'levelProgressPercent', 'progressPercent');
  const checkedIn =
    bool(dash, 'checkedInToday', 'hasCheckedIn') ?? bool(game, 'checkedInToday') ?? false;

  const stats = [
    { icon: Flame, label: tc('streak'), value: num(game, 'streakDays', 'currentStreak', 'streak'), suffix: tc('days'), className: 'text-star-400' },
    { icon: Heart, label: tc('hearts'), value: num(game, 'hearts', 'heartCount', 'tim'), className: 'text-heart-400' },
    { icon: Star, label: tc('stars'), value: num(game, 'stars', 'totalStars', 'sao'), className: 'text-star-300' },
    { icon: Gem, label: tc('gems'), value: num(game, 'gems', 'gemCount', 'linhThach', 'crystals'), className: 'text-gem-300' },
  ];

  return (
    <div className="grid gap-6">
      <PageHeader
        title={displayName ? `${t('hello')}, ${displayName}!` : t('title')}
        subtitle={t('title')}
        action={
          <Button
            variant={checkedIn || checkIn.isSuccess ? 'secondary' : 'star'}
            disabled={checkedIn || checkIn.isPending || checkIn.isSuccess}
            onClick={() => checkIn.mutate()}
          >
            <CalendarCheck2 aria-hidden />
            {checkedIn || checkIn.isSuccess ? t('checkedIn') : t('checkIn')}
          </Button>
        }
      />

      <section aria-label={tc('score')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-3 pt-5">
              <stat.icon className={`size-8 ${stat.className}`} aria-hidden />
              <div>
                <p className="text-2xl font-black leading-none">
                  {stat.value == null ? '—' : formatNumber(stat.value, locale)}
                  {stat.suffix && stat.value != null ? (
                    <span className="ml-1 text-sm font-bold text-ink-400">{stat.suffix}</span>
                  ) : null}
                </p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wide text-ink-400">
                  {stat.label}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {level != null || levelName ? (
        <Card>
          <CardContent className="grid gap-2 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-extrabold">
                {tc('level')} {level ?? ''} {levelName ? `· ${levelName}` : ''}
              </p>
              {num(game, 'xp', 'experiencePoints') != null ? (
                <Badge variant="gem">
                  {formatNumber(num(game, 'xp', 'experiencePoints'), locale)} {tc('xp')}
                </Badge>
              ) : null}
            </div>
            {xpProgress != null ? <Progress value={xpProgress} label={tc('level')} /> : null}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Button asChild size="lg">
          <Link href="/path">
            <Map aria-hidden /> {t('continueLearning')}
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/games">
            <Gamepad2 aria-hidden /> {t('quickGames')}
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/srs">
            <Languages aria-hidden /> {t('quickSrs')}
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="missions-heading">
          <h2 id="missions-heading" className="mb-3 text-xl font-extrabold">
            {t('missionsTitle')}
          </h2>
          {missions.length === 0 ? (
            <EmptyState message={t('missionsEmpty')} />
          ) : (
            <ul className="grid gap-3">
              {missions.map((mission, index) => {
                const done =
                  bool(mission, 'isCompleted', 'completed', 'done') ??
                  (num(mission, 'progressPercent', 'progress') ?? 0) >= 100;
                const progress = num(mission, 'progressPercent', 'progress');
                return (
                  <li key={String(mission['id'] ?? index)}>
                    <Card>
                      <CardContent className="grid gap-2 pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold">{titleOf(mission)}</p>
                          {done ? <Badge variant="brand">{tc('done')}</Badge> : null}
                        </div>
                        {str(mission, 'description') ? (
                          <p className="text-sm text-ink-400">{str(mission, 'description')}</p>
                        ) : null}
                        {progress != null ? (
                          <Progress value={progress} label={titleOf(mission)} />
                        ) : null}
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="grid content-start gap-6">
          <section aria-labelledby="pet-heading">
            <h2 id="pet-heading" className="mb-3 text-xl font-extrabold">
              {t('petTitle')}
            </h2>
            <Card>
              <CardContent className="flex items-center gap-4 pt-5">
                <span className="grid size-16 shrink-0 place-items-center rounded-3xl bg-gem-500/20 text-gem-300">
                  <PawPrint className="size-9" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-extrabold">
                    {str(pet, 'name', 'petName') ?? t('petTitle')}
                  </p>
                  <p className="text-sm text-ink-400">
                    {str(pet, 'species', 'type', 'stage') ?? ''}
                    {num(pet, 'level') != null
                      ? ` · ${tc('level')} ${num(pet, 'level')}`
                      : ''}
                  </p>
                  {num(pet, 'happiness', 'hunger', 'energy') != null ? (
                    <Progress
                      className="mt-2"
                      barClassName="bg-gem-400"
                      value={num(pet, 'happiness', 'hunger', 'energy') ?? 0}
                      label={t('petTitle')}
                    />
                  ) : null}
                </div>
                <Button
                  variant="secondary"
                  disabled={feedPet.isPending}
                  onClick={() => feedPet.mutate()}
                >
                  {t('feedPet')}
                </Button>
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="achievements-heading">
            <h2 id="achievements-heading" className="mb-3 text-xl font-extrabold">
              {t('achievementsTitle')}
            </h2>
            {achievementItems.length === 0 ? (
              <EmptyState message={t('achievementsEmpty')} />
            ) : (
              <ul className="flex flex-wrap gap-2">
                {achievementItems.slice(0, 12).map((item, index) => (
                  <li key={String(item['id'] ?? index)}>
                    <Badge variant={bool(item, 'isUnlocked', 'unlocked', 'earned') === false ? 'outline' : 'star'}>
                      <Trophy className="size-3.5" aria-hidden /> {titleOf(item)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Button asChild variant="outline" className="justify-self-start">
            <Link href="/parent">
              <Users aria-hidden /> {t('parentCta')}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
