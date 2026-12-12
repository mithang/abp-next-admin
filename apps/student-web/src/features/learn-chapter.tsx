'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import { asRecord, bool, list, num, str } from '@/lib/api/types';

/** Học một chương: POST learning/chapters/{id}/start → attemptId + câu hỏi → nộp learning/attempts. */
export function LearnChapterFeature({ chapterId }: { chapterId: string }) {
  const t = useTranslations('learn');
  const tp = useTranslations('path');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['chapter', chapterId],
    queryFn: () => endpoints.startChapter(chapterId),
    retry: false,
    staleTime: Infinity,
  });

  const header = (
    <PageHeader
      title={t('title')}
      subtitle={tp('mapHint')}
      icon={BookOpen}
      tone="mint"
      action={
        <Button asChild variant="ghost">
          <Link href="/path">
            <ArrowLeft aria-hidden /> {t('backToPath')}
          </Link>
        </Button>
      }
    />
  );

  if (query.isPending) {
    return (
      <>
        {header}
        <LoadingState rows={2} />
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

  const data = asRecord(query.data);
  const questions = list(data, 'questions', 'items');
  const attemptId = str(data, 'attemptId', 'id');

  return (
    <div>
      {header}
      <QuestionRunner
        key={attemptId ?? chapterId}
        questions={questions}
        hearts={num(data, 'hearts')}
        unlimitedHearts={bool(data, 'unlimitedHearts')}
        exitHref="/path"
        emptyMessage={t('empty')}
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
          void queryClient.invalidateQueries({ queryKey: ['learning-path'] });
          void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
          void queryClient.invalidateQueries({ queryKey: ['achievements'] });
        }}
        onReplay={() => void query.refetch()}
      />
    </div>
  );
}
