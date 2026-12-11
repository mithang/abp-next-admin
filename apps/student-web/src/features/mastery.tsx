'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  CalendarCheck2,
  Flame,
  Lightbulb,
  Star,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { SectionTitle, StatCard } from '@/components/gamification/widgets';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  bool,
  list,
  localTitle,
  num,
  str,
  type ApiRecord,
} from '@/lib/api/types';
import { formatNumber, cn } from '@/lib/utils';

function heatClass(value: number, checkedIn: boolean): string {
  if (value >= 20) return 'bg-mint-400 shadow-[0_0_8px_rgb(52_211_153/0.6)]';
  if (value >= 10) return 'bg-mint-500/80';
  if (value >= 1) return 'bg-brand-500/70';
  if (checkedIn) return 'bg-star-400/70';
  return 'bg-night-700';
}

/**
 * Mức thành thạo: learning/path (sao học đoạn/unit) + learning-history
 * (heatmap ngày thật) + learning/weakness (độ chính xác, kỹ năng yếu, gợi ý).
 */
export function MasteryFeature() {
  const t = useTranslations('mastery');
  const tc = useTranslations('common');
  const locale = useLocale();
  const path = useQuery({ queryKey: ['learning-path'], queryFn: endpoints.learningPath, retry: false });
  const historyWeek = useQuery({
    queryKey: ['learning-history', 'week'],
    queryFn: () => endpoints.learningHistory('week'),
    retry: false,
  });
  const historyMonth = useQuery({
    queryKey: ['learning-history', 'month'],
    queryFn: () => endpoints.learningHistory('month'),
    retry: false,
  });
  const weakness = useQuery({ queryKey: ['weakness'], queryFn: endpoints.weakness, retry: false });

  const header = (
    <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Target} tone="mint" />
  );
  if (path.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (path.isError) {
    return (
      <>
        {header}
        <ErrorState error={path.error} onRetry={() => void path.refetch()} />
      </>
    );
  }

  const root = asRecord(path.data);
  let stages = list(root, 'stages', 'courseStages', 'levels');
  if (stages.length === 0) stages = asList(path.data);

  const weak = asRecord(weakness.data);
  const accuracy = num(weak, 'overallAccuracyPercent', 'accuracyPercent');
  const totalAnswered = num(weak, 'totalAnswered');
  const weakest = list(weak, 'weakestSkills', 'byQuestionType');
  const suggested = list(weak, 'suggestedTasks');

  const historyCards = [
    { label: t('thisWeek'), data: asRecord(historyWeek.data) },
    { label: t('thisMonth'), data: asRecord(historyMonth.data) },
  ];

  const taskHref = (task: ApiRecord): string => {
    const kind = (str(task, 'kind', 'type') ?? '').toLowerCase();
    const ref = str(task, 'referenceId');
    if (kind.includes('chapter') && ref) return `/learn/${ref}`;
    if (kind.includes('game')) return ref ? `/games/${ref}` : '/games';
    if (kind.includes('wrong')) return '/wrong-answers';
    return '/path';
  };

  return (
    <div className="grid gap-7">
      {header}

      {(accuracy != null || totalAnswered != null) && (
        <section aria-label={t('accuracy')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            icon={Zap}
            tone="mint"
            label={t('accuracy')}
            value={accuracy != null ? `${Math.round(accuracy)}%` : '—'}
          />
          <StatCard
            icon={Target}
            tone="sky"
            label={t('totalAnswered')}
            value={formatNumber(totalAnswered, locale)}
          />
          <StatCard
            icon={Flame}
            tone="coral"
            label={t('activeDays')}
            value={formatNumber(num(historyCards[1]?.data ?? {}, 'activeDays'), locale)}
          />
          <StatCard
            icon={Star}
            tone="gold"
            label={tc('stars')}
            value={formatNumber(
              stages.reduce((sum, stage) => sum + (num(stage, 'earnedStars') ?? 0), 0),
              locale,
            )}
          />
        </section>
      )}

      <section aria-labelledby="history-heading">
        <SectionTitle icon={TrendingUp} tone="sky" id="history-heading">
          {t('heatmap')}
        </SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {historyCards.map((card) => {
            const days = asList(card.data['days'] ?? card.data['heatmap'] ?? card.data['items']);
            const totalQuestions = num(card.data, 'totalQuestions');
            const totalCorrect = num(card.data, 'totalCorrect');
            const activeDays = num(card.data, 'activeDays');
            return (
              <Card key={card.label} className="overflow-hidden">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    {card.label}
                    {activeDays != null ? (
                      <Badge variant="coral">
                        <Flame className="size-3.5" aria-hidden /> {activeDays} {tc('days')}
                      </Badge>
                    ) : null}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <div className="flex flex-wrap gap-2">
                    {totalQuestions != null ? (
                      <Badge variant="brand">
                        {formatNumber(totalQuestions, locale)} {t('totalAnswered')}
                      </Badge>
                    ) : null}
                    {totalCorrect != null && totalQuestions ? (
                      <Badge variant="mint">
                        {t('accuracy')}: {Math.round((totalCorrect / totalQuestions) * 100)}%
                      </Badge>
                    ) : null}
                  </div>
                  {days.length > 0 ? (
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="img"
                      aria-label={`${card.label}: ${activeDays ?? days.length} ${t('activeDays')}`}
                    >
                      {days.slice(0, 31).map((day, index) => {
                        const value =
                          num(day, 'questionsAnswered', 'minutes', 'count', 'value', 'xp') ?? 0;
                        const checkedIn = bool(day, 'checkedIn') ?? false;
                        const date = str(day, 'date');
                        return (
                          <span
                            key={date ?? index}
                            title={`${date ?? ''} · ${value}${checkedIn ? ` · ${t('checkedIn')}` : ''}`}
                            className={cn('size-5 rounded-md transition hover:scale-125', heatClass(value, checkedIn))}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-ink-400">{tc('empty')}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {weakest.length > 0 || suggested.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {weakest.length > 0 ? (
            <section aria-labelledby="weak-heading">
              <SectionTitle icon={Target} tone="rose" id="weak-heading">
                {t('weakest')}
              </SectionTitle>
              <Card>
                <CardContent className="grid gap-4 pt-5">
                  {weakest.slice(0, 5).map((skill, index) => {
                    const percent = num(skill, 'accuracyPercent', 'accuracy') ?? 0;
                    const name = str(skill, 'skillTag', 'skill', 'name') ?? '—';
                    return (
                      <div key={index}>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="truncate font-extrabold">{name}</span>
                          <span className="shrink-0 text-sm font-black tabular-nums text-ink-300">
                            {Math.round(percent)}%
                            {num(skill, 'totalAnswered') != null
                              ? ` · ${num(skill, 'correctCount') ?? 0}/${num(skill, 'totalAnswered')}`
                              : ''}
                          </span>
                        </div>
                        <Progress
                          value={percent}
                          label={name}
                          barClassName={
                            percent >= 80
                              ? 'bg-[linear-gradient(90deg,#059669,#34d399)]'
                              : percent >= 50
                                ? 'bg-[linear-gradient(90deg,#d97706,#fcd34d)]'
                                : 'bg-[linear-gradient(90deg,#e11d48,#fb7185)]'
                          }
                        />
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </section>
          ) : null}

          {suggested.length > 0 ? (
            <section aria-labelledby="suggested-heading">
              <SectionTitle icon={Lightbulb} tone="gold" id="suggested-heading">
                {t('suggested')}
              </SectionTitle>
              <ul className="grid gap-3">
                {suggested.slice(0, 4).map((task, index) => (
                  <li key={index}>
                    <Link
                      href={taskHref(task)}
                      className="flex items-center gap-3.5 rounded-[var(--radius-card)] border border-star-400/30 bg-gradient-to-b from-star-400/10 to-night-900 p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5 hover:border-star-400/60"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 text-white">
                        <Lightbulb className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-extrabold">
                        {localTitle(task, locale)}
                      </span>
                      <ArrowRight className="size-5 shrink-0 text-ink-400" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      <section aria-label={t('title')}>
        <SectionTitle icon={CalendarCheck2} tone="mint">
          {t('title')}
        </SectionTitle>
        {stages.length === 0 ? (
          <EmptyState message={t('empty')} />
        ) : (
          <ul className="grid gap-4">
            {stages.map((stage, stageIndex) => {
              const earned = num(stage, 'earnedStars');
              const total = num(stage, 'totalStars');
              const progress =
                num(stage, 'progressPercent', 'progress', 'masteryPercent') ??
                (earned != null && total ? Math.round((earned / total) * 100) : undefined);
              const units = list(stage, 'units');
              return (
                <li key={String(stage['id'] ?? stageIndex)}>
                  <Card className="overflow-hidden transition hover:border-mint-400/50">
                    <CardContent className="grid gap-3.5 pt-5">
                      <p className="flex flex-wrap items-center gap-2.5 text-lg font-black">
                        <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-mint-400 to-teal-600 text-white">
                          <Target className="size-5" aria-hidden />
                        </span>
                        {localTitle(stage, locale)}
                        {earned != null && total != null ? (
                          <Badge variant="star" className="ml-auto">
                            <Star className="size-3.5" fill="currentColor" aria-hidden />
                            {earned}/{total}
                          </Badge>
                        ) : progress != null ? (
                          <Badge variant="mint" className="ml-auto">
                            {Math.round(progress)}%
                          </Badge>
                        ) : null}
                      </p>
                      {progress != null ? (
                        <Progress value={progress} label={localTitle(stage, locale)} />
                      ) : null}
                      {units.length > 0 ? (
                        <ul className="grid gap-2.5">
                          {units.map((unit, unitIndex) => {
                            const chapters = list(unit, 'chapters', 'lessons');
                            const done = chapters.filter(
                              (chapter) => (num(chapter, 'bestStars') ?? 0) > 0,
                            ).length;
                            const unitProgress =
                              num(unit, 'progressPercent', 'progress', 'masteryPercent') ??
                              (chapters.length > 0
                                ? Math.round((done / chapters.length) * 100)
                                : undefined);
                            return (
                              <li key={String(unit['id'] ?? unitIndex)} className="flex items-center gap-3">
                                <span className="w-44 shrink-0 truncate text-sm font-bold text-ink-300">
                                  {localTitle(unit, locale)}
                                </span>
                                {unitProgress != null ? (
                                  <>
                                    <Progress
                                      className="flex-1"
                                      barClassName="bg-[linear-gradient(90deg,#8b5cf6,#ec4899)]"
                                      value={unitProgress}
                                      label={localTitle(unit, locale)}
                                    />
                                    <span className="w-14 shrink-0 text-right text-sm font-extrabold tabular-nums">
                                      {done}/{chapters.length}
                                    </span>
                                  </>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Button asChild variant="secondary" className="justify-self-start">
        <Link href="/path">
          {tc('continuePath')} <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}
