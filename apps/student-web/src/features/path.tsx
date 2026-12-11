'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Check,
  Gem,
  Lock,
  Map,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { Mascot } from '@/components/gamification/mascot';
import { StarsRow } from '@/components/gamification/widgets';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  chapterState,
  idOf,
  list,
  localTitle,
  num,
  type ApiRecord,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

const STAGE_THEMES = [
  {
    banner: 'from-sky-500/30 via-blue-700/15 to-night-900 border-sky-400/40',
    node: 'from-sky-300 to-blue-600 shadow-[0_7px_0_#1e3a8a,0_14px_30px_rgb(14_165_233/0.45)]',
    mascot: 'aqua' as const,
  },
  {
    banner: 'from-emerald-500/30 via-teal-700/15 to-night-900 border-emerald-400/40',
    node: 'from-emerald-300 to-teal-600 shadow-[0_7px_0_#064e3b,0_14px_30px_rgb(16_185_129/0.45)]',
    mascot: 'mint' as const,
  },
  {
    banner: 'from-violet-500/30 via-purple-700/15 to-night-900 border-violet-400/40',
    node: 'from-violet-300 to-purple-600 shadow-[0_7px_0_#4c1d95,0_14px_30px_rgb(139_92_246/0.45)]',
    mascot: 'violet' as const,
  },
  {
    banner: 'from-amber-500/30 via-orange-700/15 to-night-900 border-amber-400/40',
    node: 'from-amber-300 to-orange-600 shadow-[0_7px_0_#7c2d12,0_14px_30px_rgb(245_158_11/0.45)]',
    mascot: 'gold' as const,
  },
];

/** Độ lệch ngang uốn lượn của node theo vị trí (pattern bản đồ). */
const OFFSETS = [0, 1, 1.7, 1, 0, -1, -1.7, -1];

function ChapterNode({
  chapter,
  index,
  theme,
  isCurrent,
}: {
  chapter: ApiRecord;
  index: number;
  theme: (typeof STAGE_THEMES)[number];
  isCurrent: boolean;
}) {
  const t = useTranslations('path');
  const tc = useTranslations('common');
  const locale = useLocale();
  const state = chapterState(chapter);
  const stars = num(chapter, 'bestStars', 'stars', 'starsEarned') ?? 0;
  const questionCount = num(chapter, 'questionCount', 'totalQuestions');
  const reward = num(chapter, 'rewardSpiritStones', 'reward');
  const offset = OFFSETS[index % OFFSETS.length] ?? 0;
  const title = localTitle(chapter, locale);

  const node = (
    <span
      className={cn(
        'relative grid size-[4.5rem] shrink-0 place-items-center rounded-full text-white transition-all sm:size-20',
        state === 'locked'
          ? 'border-2 border-night-600 bg-gradient-to-b from-night-700 to-night-800 text-ink-400 shadow-[0_7px_0_#04060f]'
          : state === 'completed'
            ? 'bg-gradient-to-b from-mint-300 to-teal-600 shadow-[0_7px_0_#064e3b,0_14px_30px_rgb(16_185_129/0.4)]'
            : cn('bg-gradient-to-b', theme.node),
        isCurrent && 'ec-pulse-ring scale-110',
      )}
    >
      {state === 'locked' ? (
        <Lock className="size-8" aria-hidden />
      ) : state === 'completed' ? (
        <Check className="size-10" strokeWidth={3.5} aria-hidden />
      ) : (
        <Play className="ml-1 size-9" fill="currentColor" aria-hidden />
      )}
      {isCurrent ? (
        <span className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-b from-star-300 to-amber-500 px-3 py-1 text-[0.65rem] font-black uppercase tracking-wide text-night-950 shadow-lg">
          {t('youAreHere')}
        </span>
      ) : null}
    </span>
  );

  const card = (
    <div
      className={cn(
        'min-w-0 flex-1 rounded-3xl border p-4 shadow-[var(--shadow-pop)] backdrop-blur transition',
        state === 'locked'
          ? 'border-night-700/70 bg-night-900/70 opacity-75'
          : 'border-night-600/80 bg-night-850/95 group-hover:border-brand-400/60',
        isCurrent && 'border-star-400/60 bg-gradient-to-r from-star-400/10 to-night-850',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 font-extrabold leading-snug">{title}</p>
        <StarsRow value={stars} label={`${stars} ${tc('stars')}`} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge
          variant={
            state === 'completed' ? 'mint' : state === 'locked' ? 'outline' : 'star'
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
        {questionCount != null ? (
          <Badge variant="brand">
            <BookOpen className="size-3.5" aria-hidden />
            {t('questions', { count: questionCount })}
          </Badge>
        ) : null}
        {reward != null && state !== 'completed' ? (
          <Badge variant="gem">
            <Gem className="size-3.5" aria-hidden />
            {t('rewardStones', { count: reward })}
          </Badge>
        ) : null}
        {state !== 'locked' ? (
          <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-black text-brand-300">
            {state === 'completed' ? (
              <>
                <RotateCcw className="size-4" aria-hidden /> {t('replayChapter')}
              </>
            ) : state === 'inProgress' ? (
              <>
                <Play className="size-4" fill="currentColor" aria-hidden /> {t('continueChapter')}
              </>
            ) : (
              <>
                <Play className="size-4" fill="currentColor" aria-hidden /> {t('startChapter')}
              </>
            )}
          </span>
        ) : (
          <span className="ml-auto text-xs font-semibold text-ink-400">{t('lockedDesc')}</span>
        )}
      </div>
    </div>
  );

  const row = (
    <div
      className="relative flex items-center gap-4"
      style={{ transform: `translateX(${offset * 1.1}rem)` }}
    >
      {node}
      {card}
    </div>
  );

  if (state === 'locked' || !idOf(chapter)) {
    return (
      <li aria-disabled className="relative">
        {row}
      </li>
    );
  }
  return (
    <li className="relative">
      <Link
        href={`/learn/${idOf(chapter)}`}
        aria-label={`${title} — ${state === 'completed' ? t('completed') : t('startChapter')}`}
        className="group block rounded-[2rem] transition hover:-translate-y-0.5"
      >
        {row}
      </Link>
    </li>
  );
}

/**
 * Bản đồ lộ trình: học đoạn (banner gradient + sao) → unit → chương node
 * uốn lượn trên đường mòn đứt nét, node khóa/đang học/hoàn thành + sao.
 * Dữ liệu thật GET learning/path (LearningPathStageDto...).
 */
export function PathFeature() {
  const t = useTranslations('path');
  const locale = useLocale();
  const query = useQuery({ queryKey: ['learning-path'], queryFn: endpoints.learningPath });

  const header = (
    <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Map} tone="mint" />
  );
  if (query.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  const root = asRecord(query.data);
  let stages = list(root, 'stages', 'courseStages', 'levels');
  if (stages.length === 0) stages = asList(query.data);
  const hasNested = stages.some(
    (stage) => list(stage, 'units').length > 0 || list(stage, 'chapters').length > 0,
  );
  if (stages.length > 0 && !hasNested) {
    stages = [{ nameVi: t('title'), chapters: stages }];
  }

  // Node hiện tại = chương inProgress đầu tiên, hoặc chương mở đầu tiên.
  let currentChapterId: string | undefined;
  outer: for (const stage of stages) {
    const units = list(stage, 'units');
    const groups =
      units.length > 0 ? units.map((unit) => list(unit, 'chapters', 'lessons')) : [list(stage, 'chapters', 'lessons')];
    for (const chapters of groups) {
      for (const chapter of chapters) {
        if (chapterState(chapter) === 'inProgress') {
          currentChapterId = idOf(chapter);
          break outer;
        }
        if (!currentChapterId && chapterState(chapter) === 'open') {
          currentChapterId = idOf(chapter);
        }
      }
    }
  }

  return (
    <div>
      {header}
      {stages.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <div className="grid gap-10">
          {stages.map((stage, stageIndex) => {
            const theme = STAGE_THEMES[stageIndex % STAGE_THEMES.length] as (typeof STAGE_THEMES)[number];
            const units = list(stage, 'units');
            const directChapters = list(stage, 'chapters', 'lessons');
            const earnedStars = num(stage, 'earnedStars');
            const totalStars = num(stage, 'totalStars');
            const progress =
              num(stage, 'progressPercent', 'progress') ??
              (earnedStars != null && totalStars
                ? Math.round((earnedStars / totalStars) * 100)
                : undefined);
            const groups =
              units.length > 0
                ? units.map((unit) => ({ unit, chapters: list(unit, 'chapters', 'lessons') }))
                : [{ unit: undefined as ApiRecord | undefined, chapters: directChapters }];
            let nodeIndex = 0;

            return (
              <section key={idOf(stage) || stageIndex} aria-label={localTitle(stage, locale)}>
                <div
                  className={cn(
                    'relative overflow-hidden rounded-[2rem] border bg-gradient-to-br p-5 shadow-[var(--shadow-pop)] sm:p-6',
                    theme.banner,
                  )}
                >
                  <Mascot
                    variant={theme.mascot}
                    mood="happy"
                    className="ec-bob absolute -bottom-6 right-3 size-28 opacity-95 sm:size-32"
                  />
                  <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-ink-300">
                    <Sparkles className="size-4" aria-hidden /> {stageIndex + 1} / {stages.length}
                  </p>
                  <h2 className="mt-1.5 max-w-[75%] text-2xl font-black tracking-tight sm:text-3xl">
                    {localTitle(stage, locale)}
                  </h2>
                  <div className="mt-4 flex max-w-md items-center gap-3">
                    {progress != null ? (
                      <Progress value={progress} label={localTitle(stage, locale)} className="flex-1" />
                    ) : null}
                    {earnedStars != null && totalStars != null ? (
                      <Badge variant="star" className="shrink-0">
                        {t('stageProgress', { earned: earnedStars, total: totalStars })}
                      </Badge>
                    ) : progress != null ? (
                      <span className="shrink-0 font-black tabular-nums">{Math.round(progress)}%</span>
                    ) : null}
                  </div>
                </div>

                <div className="relative mx-auto mt-8 grid max-w-3xl gap-8 px-1 sm:px-6">
                  {/* Đường mòn uốn lượn phía sau các node */}
                  <svg
                    aria-hidden
                    className="pointer-events-none absolute bottom-8 left-[2.6rem] top-8 w-10 text-night-600 sm:left-[3.4rem]"
                    preserveAspectRatio="none"
                    viewBox="0 0 40 100"
                  >
                    <path
                      d="M20 0 C38 18 2 34 20 50 C38 66 2 82 20 100"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeDasharray="1 7"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {groups.map((group, groupIndex) => {
                    const doneCount = group.chapters.filter(
                      (chapter) => chapterState(chapter) === 'completed',
                    ).length;
                    return (
                      <div key={group.unit ? idOf(group.unit) || groupIndex : groupIndex} className="relative">
                        {group.unit ? (
                          <h3 className="mb-12 flex flex-wrap items-center gap-2.5 pl-1 text-lg font-black">
                            <Badge variant="gem" className="px-3 py-1 text-sm">
                              {t('unit')} {groupIndex + 1}
                            </Badge>
                            {localTitle(group.unit, locale)}
                            <span className="text-sm font-bold text-ink-400">
                              {t('unitProgress', {
                                done: doneCount,
                                total: group.chapters.length,
                              })}
                            </span>
                          </h3>
                        ) : null}
                        <ol className="grid gap-6 pt-2">
                          {group.chapters.map((chapter) => {
                            const index = nodeIndex;
                            nodeIndex += 1;
                            return (
                              <ChapterNode
                                key={idOf(chapter) || index}
                                chapter={chapter}
                                index={index}
                                theme={theme}
                                isCurrent={idOf(chapter) === currentChapterId}
                              />
                            );
                          })}
                        </ol>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
