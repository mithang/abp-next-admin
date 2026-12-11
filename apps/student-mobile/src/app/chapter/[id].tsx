import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GameScreen, QueryState } from '../../components/game-ui';
import { startChapter, submitAttempt } from '../../features/learning/api';
import { QuizPlayer } from '../../features/learning/QuizPlayer';
import { asArray, idOf } from '../../lib/normalize';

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
  });
  const questions = asArray(query.data, 'questions');
  return (
    <GameScreen title={params.title || t('quiz.title')} testID="chapter-screen">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        <QuizPlayer
          questions={questions}
          onAnswer={(q, answer) =>
            submitAttempt({
              chapterId,
              questionId: idOf(q),
              answer,
              selectedOptionId: answer,
            })
          }
          onFinish={() => {
            void qc.invalidateQueries({ queryKey: ['ec'] });
            router.back();
          }}
        />
      </QueryState>
    </GameScreen>
  );
}
