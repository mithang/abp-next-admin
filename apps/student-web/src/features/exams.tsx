'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardCheck, FileQuestion, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  idOf,
  list,
  num,
  str,
  titleOf,
  type ApiRecord,
} from '@/lib/api/types';
import { formatDate } from '@/lib/utils';

/**
 * Placement: POST placement/start → trả lời từng câu placement/{id}/answer
 * (runner nộp qua onSubmitAnswer) → GET placement/{id}/result.
 * Exam thường: danh sách exams, câu hỏi kèm trong exam nếu backend trả về,
 * nộp qua learning/attempts với examId.
 */
export function ExamsFeature() {
  const t = useTranslations('exams');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [placement, setPlacement] = useState<{
    id: string;
    questions: ApiRecord[];
  } | null>(null);
  const [placementResult, setPlacementResult] = useState<ApiRecord | null>(null);
  const [activeExam, setActiveExam] = useState<ApiRecord | null>(null);

  const exams = useQuery({ queryKey: ['exams'], queryFn: endpoints.exams });
  const startPlacement = useMutation({
    mutationFn: endpoints.placementStart,
    onSuccess: (data) => {
      const record = asRecord(data);
      let questions = list(record, 'questions', 'items');
      if (questions.length === 0) questions = asList(data);
      setPlacementResult(null);
      setPlacement({
        id: str(record, 'id', 'placementId', 'attemptId', 'sessionId') ?? '',
        questions,
      });
    },
  });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;

  if (placementResult) {
    const stage = str(
      placementResult,
      'recommendedStage',
      'stageName',
      'stage',
      'level',
      'cefrLevel',
    );
    const score = num(placementResult, 'score', 'totalScore', 'bandScore');
    return (
      <div>
        {header}
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Trophy className="size-12 text-star-400" aria-hidden />
            <h2 className="text-2xl font-black">{t('placementResult')}</h2>
            {stage ? (
              <p className="text-lg">
                {t('recommendedStage')}:{' '}
                <span className="font-extrabold text-brand-300">{stage}</span>
              </p>
            ) : null}
            {score != null ? (
              <Badge variant="star">
                {tc('score')}: {score}
              </Badge>
            ) : null}
            {str(placementResult, 'message', 'description') ? (
              <p className="max-w-md text-ink-300">
                {str(placementResult, 'message', 'description')}
              </p>
            ) : null}
            <Button variant="secondary" onClick={() => setPlacementResult(null)}>
              {t('title')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (placement) {
    return (
      <div>
        {header}
        <h2 className="mb-4 text-xl font-extrabold">{t('placementTitle')}</h2>
        <QuestionRunner
          questions={placement.questions}
          emptyMessage={t('examEmpty')}
          finishLabel={t('placementResult')}
          onSubmitAnswer={(payload) =>
            placement.id
              ? endpoints.placementAnswer(placement.id, payload)
              : endpoints.submitAttempt(payload)
          }
          onFinish={() => {
            if (!placement.id) {
              setPlacement(null);
              return;
            }
            endpoints
              .placementResult(placement.id)
              .then((result) => {
                setPlacementResult(asRecord(result));
                setPlacement(null);
              })
              .catch(() => setPlacement(null));
          }}
        />
      </div>
    );
  }

  if (activeExam) {
    const questions = list(activeExam, 'questions', 'items');
    return (
      <div>
        {header}
        <h2 className="mb-4 text-xl font-extrabold">{titleOf(activeExam)}</h2>
        <QuestionRunner
          questions={questions}
          examId={idOf(activeExam)}
          emptyMessage={t('examEmpty')}
          onSubmitAnswer={(payload) => endpoints.submitAttempt(payload)}
        />
        <Button variant="secondary" className="mt-6" onClick={() => setActiveExam(null)}>
          {t('title')}
        </Button>
      </div>
    );
  }

  const examItems = asList(exams.data);

  return (
    <div>
      {header}
      <Card className="mb-6 border-gem-500/40 bg-gem-500/10">
        <CardHeader>
          <span className="mb-1 grid size-12 place-items-center rounded-2xl bg-gem-500/20 text-gem-300">
            <ClipboardCheck className="size-7" aria-hidden />
          </span>
          <CardTitle>{t('placementTitle')}</CardTitle>
          <CardDescription>{t('placementDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {startPlacement.isError ? (
            <p role="alert" className="mb-3 text-sm font-semibold text-heart-400">
              {startPlacement.error instanceof Error ? startPlacement.error.message : ''}
            </p>
          ) : null}
          <Button
            size="lg"
            disabled={startPlacement.isPending}
            onClick={() => startPlacement.mutate()}
          >
            {t('startPlacement')}
          </Button>
        </CardContent>
      </Card>

      {exams.isPending ? (
        <LoadingState rows={2} />
      ) : exams.isError ? (
        <ErrorState error={exams.error} onRetry={() => void exams.refetch()} />
      ) : examItems.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {examItems.map((exam, index) => {
            const due = str(exam, 'dueDate', 'deadline', 'endDate', 'scheduledAt');
            const status = str(exam, 'status', 'state');
            return (
              <li key={idOf(exam) || index}>
                <Card className="flex h-full flex-col">
                  <CardHeader>
                    <span className="mb-1 grid size-11 place-items-center rounded-2xl bg-brand-500/15 text-brand-300">
                      <FileQuestion className="size-6" aria-hidden />
                    </span>
                    <CardTitle>{titleOf(exam)}</CardTitle>
                    {str(exam, 'description') ? (
                      <CardDescription>{str(exam, 'description')}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="mt-auto grid gap-3">
                    <div className="flex flex-wrap gap-2">
                      {status ? <Badge>{status}</Badge> : null}
                      {due ? <Badge variant="outline">{formatDate(due, locale, true)}</Badge> : null}
                      {num(exam, 'questionCount', 'totalQuestions') != null ? (
                        <Badge variant="gem">
                          {num(exam, 'questionCount', 'totalQuestions')}
                        </Badge>
                      ) : null}
                    </div>
                    <Button variant="secondary" onClick={() => setActiveExam(exam)}>
                      {tc('start')}
                    </Button>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
