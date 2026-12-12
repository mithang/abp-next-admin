'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Flame,
  NotebookPen,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { MascotBubble } from '@/components/gamification/mascot';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  bool,
  idOf,
  list,
  localStr,
  num,
  str,
} from '@/lib/api/types';
import { formatDate, cn } from '@/lib/utils';

const TYPE_KEYS: Record<number, string> = {
  1: 'matchTitle',
  2: 'vocabTitle',
  3: 'meaningTitle',
  4: 'dialogueTitle',
  5: 'readingTitle',
  6: 'grammarTitle',
  7: 'sentenceTitle',
  8: 'listenTitle',
  9: 'situationTitle',
  10: 'storyTitle',
};

/** Sổ câu làm sai: WrongAnswerDto thật + luyện lại qua wrong-answers/practice → attempts. */
export function WrongAnswersFeature() {
  const t = useTranslations('wrong');
  const tl = useTranslations('learn');
  const tc = useTranslations('common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [practiceData, setPracticeData] = useState<Record<string, unknown> | null>(null);

  const query = useQuery({
    queryKey: ['wrong-answers', typeFilter],
    queryFn: () => endpoints.wrongAnswers(typeFilter),
  });
  const practice = useMutation({
    mutationFn: () =>
      endpoints.practiceWrongAnswers({
        type: typeFilter ? Number(typeFilter) : undefined,
        count: 10,
      }),
    onSuccess: (data) => setPracticeData(asRecord(data)),
  });

  const header = (
    <PageHeader
      title={t('title')}
      subtitle={t('subtitle')}
      icon={NotebookPen}
      tone="rose"
      action={
        practiceData ? (
          <Button variant="ghost" onClick={() => setPracticeData(null)}>
            <ArrowLeft aria-hidden /> {t('title')}
          </Button>
        ) : undefined
      }
    />
  );

  if (query.isPending && !practiceData) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (query.isError && !practiceData) {
    return (
      <>
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  if (practiceData) {
    const questions = list(practiceData, 'questions', 'items');
    const attemptId = str(practiceData, 'attemptId', 'id');
    return (
      <div>
        {header}
        <QuestionRunner
          key={attemptId ?? 'wrong-practice'}
          questions={questions}
          hearts={num(practiceData, 'hearts')}
          unlimitedHearts={bool(practiceData, 'unlimitedHearts')}
          exitHref="/wrong-answers"
          emptyMessage={t('empty')}
          finishLabel={t('title')}
          onCheckAnswer={
            attemptId
              ? (answer) =>
                  endpoints.checkAnswer(attemptId, {
                    questionId: answer.questionId,
                    userAnswerJson: answer.userAnswerJson,
                    timeSpentSeconds: answer.timeSpentSeconds,
                  })
              : undefined
          }
          onSubmit={(answers) =>
            endpoints.submitAttempt({
              attemptId,
              answers: answers.map((answer) => ({
                questionId: answer.questionId,
                userAnswerJson: answer.userAnswerJson,
                timeSpentSeconds: answer.timeSpentSeconds,
              })),
            })
          }
          onFinish={() => {
            void queryClient.invalidateQueries({ queryKey: ['wrong-answers'] });
            void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          }}
          onReplay={() => practice.mutate()}
        />
      </div>
    );
  }

  const items = asList(query.data);
  const dueCount = items.filter((item) => bool(item, 'isDueForReview', 'due')).length;
  const types = [
    ...new Set(
      items
        .map((item) => num(item, 'questionType', 'type'))
        .filter((value): value is number => value != null),
    ),
  ].sort((a, b) => a - b);

  return (
    <div className="grid gap-5">
      {header}

      <MascotBubble mood={dueCount > 0 ? 'think' : 'happy'} variant="rose" mascotClassName="size-20">
        <p className="font-extrabold">
          {dueCount > 0 ? tc('wrongDue') : t('title')}
          {dueCount > 0 ? (
            <Badge variant="heart" className="ml-2">
              <Flame className="size-3.5" aria-hidden /> {dueCount}
            </Badge>
          ) : null}
        </p>
        <p className="mt-0.5 text-sm text-ink-300">{t('practiceDesc')}</p>
      </MascotBubble>

      {types.length > 0 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('filterAll')}>
          <button
            type="button"
            aria-pressed={!typeFilter}
            onClick={() => setTypeFilter(undefined)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-extrabold transition',
              !typeFilter
                ? 'bg-gradient-to-b from-heart-400 to-heart-500 text-white shadow-[0_4px_0_#881337]'
                : 'border border-night-600 bg-night-800 text-ink-300 hover:text-ink-100',
            )}
          >
            {t('allTypes')}
          </button>
          {types.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={typeFilter === String(type)}
              onClick={() => setTypeFilter(String(type))}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-extrabold transition',
                typeFilter === String(type)
                  ? 'bg-gradient-to-b from-heart-400 to-heart-500 text-white shadow-[0_4px_0_#881337]'
                  : 'border border-night-600 bg-night-800 text-ink-300 hover:text-ink-100',
              )}
            >
              {TYPE_KEYS[type] ? tl(TYPE_KEYS[type]) : type}
            </button>
          ))}
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <>
          <ul className="grid gap-3">
            {items.map((item, index) => {
              const prompt =
                localStr(item, locale, 'prompt') ??
                str(item, 'questionText', 'text', 'content') ??
                '—';
              const type = num(item, 'questionType', 'type');
              const due = bool(item, 'isDueForReview', 'due') ?? false;
              const resolved = bool(item, 'isResolved', 'resolved') ?? false;
              const wrongCount = num(item, 'wrongCount') ?? 0;
              const reviewCount = num(item, 'reviewCount') ?? 0;
              const nextReview = str(item, 'nextReviewAt');
              const skill = str(item, 'skillTag', 'skill');
              return (
                <li key={idOf(item) || index}>
                  <Card
                    className={cn(
                      'overflow-hidden transition hover:-translate-y-0.5',
                      due && !resolved && 'border-heart-400/50',
                      resolved && 'opacity-75',
                    )}
                  >
                    <CardContent className="flex items-start gap-4 pt-5">
                      <span
                        className={cn(
                          'grid size-12 shrink-0 place-items-center rounded-2xl text-white',
                          resolved
                            ? 'bg-gradient-to-br from-mint-400 to-teal-600'
                            : due
                              ? 'bg-gradient-to-br from-heart-400 to-rose-600 shadow-[0_6px_18px_rgb(244_63_94/0.4)]'
                              : 'bg-gradient-to-br from-night-600 to-night-700',
                        )}
                      >
                        {resolved ? (
                          <CheckCircle2 className="size-6" aria-hidden />
                        ) : (
                          <BookOpen className="size-6" aria-hidden />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold leading-relaxed">{prompt}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {resolved ? (
                            <Badge variant="mint">{t('resolved')}</Badge>
                          ) : due ? (
                            <Badge variant="heart">
                              <Flame className="size-3.5" aria-hidden /> {t('due')}
                            </Badge>
                          ) : (
                            <Badge variant="outline">{t('notDue')}</Badge>
                          )}
                          {type != null && TYPE_KEYS[type] ? (
                            <Badge variant="gem">{tl(TYPE_KEYS[type])}</Badge>
                          ) : null}
                          {skill ? (
                            <Badge>
                              {t('skill')}: {skill}
                            </Badge>
                          ) : null}
                          <Badge variant="coral">{t('wrongTimes', { count: wrongCount })}</Badge>
                          <Badge variant="brand">{t('reviewTimes', { count: reviewCount })}</Badge>
                          {nextReview && !resolved ? (
                            <Badge variant="outline">
                              <CalendarClock className="size-3.5" aria-hidden />
                              {t('nextReview', { date: formatDate(nextReview, locale) })}
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-24 z-20 flex justify-center lg:bottom-6">
            <Button
              size="xl"
              variant="coral"
              className="min-w-72 shadow-[0_18px_40px_rgb(0_0_0/0.5)]"
              disabled={practice.isPending}
              onClick={() => practice.mutate()}
            >
              <RotateCcw aria-hidden /> {t('practice')}
              {dueCount > 0 ? ` (${dueCount})` : ''}
            </Button>
          </div>
          {practice.isError ? (
            <p role="alert" className="text-center font-semibold text-heart-400">
              {practice.error instanceof Error ? practice.error.message : tc('errorGeneric')}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
