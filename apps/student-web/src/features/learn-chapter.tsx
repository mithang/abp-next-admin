'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, list, str } from '@/lib/api/types';

/** Học một chương: POST learning/chapters/{id}/start → làm câu hỏi → learning/attempts. */
export function LearnChapterFeature({ chapterId }: { chapterId: string }) {
  const t = useTranslations('learn');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['chapter', chapterId],
    queryFn: () => endpoints.startChapter(chapterId),
  });

  if (query.isPending) {
    return (
      <>
        <PageHeader title={t('title')} />
        <LoadingState rows={2} />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title={t('title')} />
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  const data = asRecord(query.data);
  const chapter = asRecord(data['chapter'] ?? data);
  let questions = list(data, 'questions', 'items');
  if (questions.length === 0) questions = list(chapter, 'questions');
  if (questions.length === 0) questions = asList(query.data);
  const title = str(chapter, 'name', 'title') ?? t('title');

  return (
    <div>
      <PageHeader
        title={title}
        action={
          <Button asChild variant="ghost">
            <Link href="/path">
              <ArrowLeft aria-hidden /> {t('backToPath')}
            </Link>
          </Button>
        }
      />
      <QuestionRunner
        questions={questions}
        chapterId={chapterId}
        emptyMessage={t('empty')}
        onSubmitAnswer={(payload) => endpoints.submitAttempt(payload)}
        onFinish={() => {
          void queryClient.invalidateQueries({ queryKey: ['learning-path'] });
          void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
        }}
      />
      <div className="mt-6">
        <Button asChild variant="secondary">
          <Link href="/path">{t('backToPath')}</Link>
        </Button>
      </div>
    </div>
  );
}
