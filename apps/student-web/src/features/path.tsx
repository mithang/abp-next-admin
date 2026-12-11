'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Check, Lock, Play, Star } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  chapterState,
  idOf,
  list,
  num,
  titleOf,
  type ApiRecord,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

function ChapterNode({ chapter, offset }: { chapter: ApiRecord; offset: number }) {
  const t = useTranslations('path');
  const state = chapterState(chapter);
  const stars = num(chapter, 'stars', 'starsEarned', 'starCount') ?? 0;
  const progress = num(chapter, 'progressPercent', 'progress');

  const node = (
    <span
      className={cn(
        'grid size-16 shrink-0 place-items-center rounded-full border-b-8 text-night-950 transition',
        state === 'completed' && 'border-brand-600 bg-brand-400',
        state === 'inProgress' && 'border-star-400 bg-star-300',
        state === 'open' && 'border-brand-600 bg-brand-500',
        state === 'locked' && 'border-night-600 bg-night-700 text-ink-400',
      )}
    >
      {state === 'locked' ? (
        <Lock className="size-7" aria-hidden />
      ) : state === 'completed' ? (
        <Check className="size-8" strokeWidth={3} aria-hidden />
      ) : (
        <Play className="size-7" fill="currentColor" aria-hidden />
      )}
    </span>
  );

  const content = (
    <div
      className="flex items-center gap-4"
      style={{ marginLeft: `${Math.abs(Math.sin(offset)) * 3}rem` }}
    >
      {node}
      <div className="min-w-0">
        <p className="truncate font-extrabold">{titleOf(chapter)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="flex gap-0.5 text-star-400" aria-label={`${stars} stars`}>
            {Array.from({ length: 3 }).map((_, index) => (
              <Star
                key={index}
                className="size-4"
                fill={index < stars ? 'currentColor' : 'none'}
                aria-hidden
              />
            ))}
          </span>
          <Badge
            variant={
              state === 'completed' ? 'brand' : state === 'locked' ? 'outline' : 'star'
            }
          >
            {state === 'locked'
              ? t('locked')
              : state === 'completed'
                ? t('completed')
                : state === 'inProgress'
                  ? t('inProgress')
                  : t('chapter')}
          </Badge>
        </div>
        {progress != null && state === 'inProgress' ? (
          <Progress className="mt-2 w-40" value={progress} label={titleOf(chapter)} />
        ) : null}
      </div>
    </div>
  );

  if (state === 'locked' || !idOf(chapter)) {
    return (
      <li aria-disabled className="opacity-70">
        {content}
      </li>
    );
  }
  return (
    <li>
      <Link
        href={`/learn/${idOf(chapter)}`}
        className="block rounded-3xl p-1 transition hover:bg-night-800/70"
      >
        {content}
      </Link>
    </li>
  );
}

/** Bản đồ lộ trình: học đoạn → unit → chương (GET learning/path). */
export function PathFeature() {
  const t = useTranslations('path');
  const query = useQuery({ queryKey: ['learning-path'], queryFn: endpoints.learningPath });

  if (query.isPending) {
    return (
      <>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <LoadingState />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  const root = asRecord(query.data);
  let stages = list(root, 'stages', 'courseStages', 'levels');
  if (stages.length === 0) stages = asList(query.data);
  // Trường hợp backend trả phẳng danh sách chương/unit: bọc thành một học đoạn.
  const hasNested = stages.some(
    (stage) => list(stage, 'units').length > 0 || list(stage, 'chapters').length > 0,
  );
  if (stages.length > 0 && !hasNested) {
    stages = [{ name: t('title'), chapters: stages }];
  }

  return (
    <div>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {stages.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <div className="grid gap-8">
          {stages.map((stage, stageIndex) => {
            const units = list(stage, 'units');
            const directChapters = list(stage, 'chapters');
            const progress = num(stage, 'progressPercent', 'progress');
            return (
              <section key={idOf(stage) || stageIndex} aria-label={titleOf(stage)}>
                <Card className="border-brand-500/40 bg-brand-500/10">
                  <CardHeader>
                    <CardTitle className="text-2xl">{titleOf(stage)}</CardTitle>
                    {progress != null ? (
                      <Progress value={progress} label={titleOf(stage)} />
                    ) : null}
                  </CardHeader>
                </Card>
                {units.length > 0 ? (
                  <div className="mt-5 grid gap-6">
                    {units.map((unit, unitIndex) => (
                      <div key={idOf(unit) || unitIndex}>
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-ink-300">
                          <Badge variant="gem">
                            {t('unit')} {unitIndex + 1}
                          </Badge>
                          {titleOf(unit)}
                        </h3>
                        <ol className="grid gap-3">
                          {list(unit, 'chapters', 'lessons').map((chapter, chapterIndex) => (
                            <ChapterNode
                              key={idOf(chapter) || chapterIndex}
                              chapter={chapter}
                              offset={chapterIndex}
                            />
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                ) : (
                  <ol className="mt-5 grid gap-3">
                    {directChapters.map((chapter, chapterIndex) => (
                      <ChapterNode
                        key={idOf(chapter) || chapterIndex}
                        chapter={chapter}
                        offset={chapterIndex}
                      />
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
