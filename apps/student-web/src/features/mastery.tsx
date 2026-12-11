'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, list, num, titleOf } from '@/lib/api/types';
import { formatNumber } from '@/lib/utils';

/**
 * Mastery suy ra từ learning/path (tiến độ học đoạn/unit) + learning-history,
 * vì CONTRACT chưa có endpoint mastery riêng.
 */
export function MasteryFeature() {
  const t = useTranslations('mastery');
  const locale = useLocale();
  const path = useQuery({ queryKey: ['learning-path'], queryFn: endpoints.learningPath });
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

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;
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

  const historyCards = [
    { label: t('thisWeek'), data: asRecord(historyWeek.data) },
    { label: t('thisMonth'), data: asRecord(historyMonth.data) },
  ];

  return (
    <div className="grid gap-6">
      {header}

      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="mb-3 text-xl font-extrabold">
          {t('historyTitle')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {historyCards.map((card) => {
            const minutes = num(card.data, 'totalMinutes', 'minutes', 'studyMinutes');
            const lessons = num(card.data, 'chaptersCompleted', 'lessonsDone', 'totalChapters', 'sessions');
            const days = asList(card.data['days'] ?? card.data['heatmap'] ?? card.data['items']);
            return (
              <Card key={card.label}>
                <CardHeader>
                  <CardTitle>{card.label}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <div className="flex flex-wrap gap-2">
                    {minutes != null ? (
                      <Badge variant="brand">
                        {formatNumber(minutes, locale)} {t('minutes')}
                      </Badge>
                    ) : null}
                    {lessons != null ? (
                      <Badge variant="gem">
                        {formatNumber(lessons, locale)} {t('lessonsDone')}
                      </Badge>
                    ) : null}
                  </div>
                  {days.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5" aria-hidden>
                      {days.slice(0, 31).map((day, index) => {
                        const value = num(day, 'minutes', 'count', 'value', 'xp') ?? 0;
                        return (
                          <span
                            key={index}
                            title={String(value)}
                            className={
                              value > 30
                                ? 'size-4 rounded bg-brand-400'
                                : value > 0
                                  ? 'size-4 rounded bg-brand-500/50'
                                  : 'size-4 rounded bg-night-700'
                            }
                          />
                        );
                      })}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-label={t('title')}>
        {stages.length === 0 ? (
          <EmptyState message={t('empty')} />
        ) : (
          <ul className="grid gap-4">
            {stages.map((stage, stageIndex) => {
              const progress = num(stage, 'progressPercent', 'progress', 'masteryPercent');
              const units = list(stage, 'units');
              return (
                <li key={String(stage['id'] ?? stageIndex)}>
                  <Card>
                    <CardContent className="grid gap-3 pt-5">
                      <p className="flex items-center gap-2 text-lg font-extrabold">
                        <Target className="size-5 text-brand-400" aria-hidden />
                        {titleOf(stage)}
                        {progress != null ? (
                          <Badge variant="brand" className="ml-auto">
                            {Math.round(progress)}%
                          </Badge>
                        ) : null}
                      </p>
                      {progress != null ? (
                        <Progress value={progress} label={titleOf(stage)} />
                      ) : null}
                      {units.length > 0 ? (
                        <ul className="grid gap-2">
                          {units.map((unit, unitIndex) => {
                            const unitProgress = num(
                              unit,
                              'progressPercent',
                              'progress',
                              'masteryPercent',
                            );
                            return (
                              <li
                                key={String(unit['id'] ?? unitIndex)}
                                className="flex items-center gap-3"
                              >
                                <span className="w-40 shrink-0 truncate text-sm font-bold text-ink-300">
                                  {titleOf(unit)}
                                </span>
                                {unitProgress != null ? (
                                  <>
                                    <Progress
                                      className="flex-1"
                                      barClassName="bg-gem-400"
                                      value={unitProgress}
                                      label={titleOf(unit)}
                                    />
                                    <span className="w-12 text-right text-sm font-bold">
                                      {Math.round(unitProgress)}%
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
    </div>
  );
}
