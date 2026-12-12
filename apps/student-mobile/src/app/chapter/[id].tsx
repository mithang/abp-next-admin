import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { QueryState, Screen } from '../../components/design/ui';
import { startChapter, submitAttempt } from '../../features/learning/api';
import { QuizPlayer } from '../../features/learning/QuizPlayer';
import { asArray, pickBool, pickNum, pickStr } from '../../lib/normalize';

/** Học một chương: start attempt → làm câu hỏi → nộp attempt nhận sao/linh thạch. */
export default function ChapterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ id: string; title?: string }>();
  const chapterId = String(params.id ?? '');
  const query = useQuery({
    queryKey: ['ec', 'chapter', chapterId],
    queryFn: () => startChapter(chapterId),
    enabled: Boolean(chapterId),
    staleTime: 0,
    gcTime: 0,
  });
  const questions = asArray(query.data, 'questions');
  const attemptId = pickStr(query.data ?? {}, ['attemptId', 'id']);

  if (query.isLoading || query.isError) {
    return (
      <Screen title={params.title || t('quiz.title')} showBack testID="chapter-screen">
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        >
          {null}
        </QueryState>
      </Screen>
    );
  }

  return (
    <QuizPlayer
      key={attemptId}
      questions={questions}
      attemptId={attemptId || undefined}
      hearts={pickNum(query.data ?? {}, ['hearts'], 5)}
      unlimitedHearts={pickBool(query.data ?? {}, ['unlimitedHearts'])}
      onSubmit={(answers) => submitAttempt(attemptId, answers)}
      onExit={() => router.back()}
      onFinish={() => {
        void qc.invalidateQueries({ queryKey: ['ec'] });
        router.back();
      }}
      onRetry={() => void query.refetch()}
    />
  );
}
