'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { NotebookPen, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import { asList, idOf, str } from '@/lib/api/types';
import { cn } from '@/lib/utils';

/** Sổ câu làm sai: lọc theo loại + luyện lại (wrong-answers/practice + attempts). */
export function WrongAnswersFeature() {
  const t = useTranslations('wrong');
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [practising, setPractising] = useState(false);

  const query = useQuery({
    queryKey: ['wrong-answers', typeFilter],
    queryFn: () => endpoints.wrongAnswers(typeFilter),
  });
  const practice = useMutation({
    mutationFn: () => endpoints.practiceWrongAnswers({ type: typeFilter }),
    onSuccess: () => setPractising(true),
    onError: () => setPractising(true), // vẫn luyện từ danh sách đã tải nếu practice lỗi
  });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;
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

  const items = asList(query.data);
  const types = [
    ...new Set(
      items
        .map((item) => str(item, 'type', 'questionType', 'kind'))
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  // Chuẩn hóa item sổ sai thành question cho runner.
  const questions = items.map((item) => {
    const nested = item['question'];
    return nested && typeof nested === 'object'
      ? { ...(nested as Record<string, unknown>), id: idOf(item) || idOf(nested as Record<string, unknown>) }
      : item;
  });

  if (practising && questions.length > 0) {
    return (
      <div>
        {header}
        <QuestionRunner
          questions={questions}
          emptyMessage={t('empty')}
          onSubmitAnswer={(payload) => endpoints.submitAttempt(payload)}
          onFinish={() => {
            void queryClient.invalidateQueries({ queryKey: ['wrong-answers'] });
            void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          }}
        />
        <Button variant="secondary" className="mt-6" onClick={() => setPractising(false)}>
          {t('title')}
        </Button>
      </div>
    );
  }

  return (
    <div>
      {header}
      {types.length > 0 ? (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t('filterAll')}>
          <button
            type="button"
            aria-pressed={!typeFilter}
            onClick={() => setTypeFilter(undefined)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-sm font-bold transition',
              !typeFilter ? 'bg-brand-500 text-night-950' : 'bg-night-800 text-ink-300',
            )}
          >
            {t('filterAll')}
          </button>
          {types.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={typeFilter === type}
              onClick={() => setTypeFilter(type)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-sm font-bold transition',
                typeFilter === type ? 'bg-brand-500 text-night-950' : 'bg-night-800 text-ink-300',
              )}
            >
              {type}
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
              const question = questions[index] ?? item;
              const prompt =
                str(question, 'prompt', 'questionText', 'question', 'text', 'content') ?? '—';
              const correctAnswer = str(
                item,
                'correctAnswer',
                'correctAnswerText',
                'answer',
                'explanation',
              );
              const type = str(item, 'type', 'questionType', 'kind');
              return (
                <li key={idOf(item) || index}>
                  <Card>
                    <CardContent className="flex items-start gap-3 pt-4">
                      <NotebookPen className="mt-0.5 size-5 shrink-0 text-heart-400" aria-hidden />
                      <div className="min-w-0">
                        <p className="font-bold">{prompt}</p>
                        {correctAnswer ? (
                          <p className="mt-1 text-sm text-brand-300">
                            {t('correctAnswer')}: {correctAnswer}
                          </p>
                        ) : null}
                        {type ? (
                          <Badge variant="gem" className="mt-2">
                            {type}
                          </Badge>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
          <Button
            size="lg"
            className="mt-6"
            disabled={practice.isPending}
            onClick={() => practice.mutate()}
          >
            <RotateCcw aria-hidden /> {t('practice')}
          </Button>
        </>
      )}
    </div>
  );
}
