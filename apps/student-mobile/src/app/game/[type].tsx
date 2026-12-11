import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GameScreen, QueryState } from '../../components/game-ui';
import { startGame, submitAttempt, type GameType } from '../../features/learning/api';
import { QuizPlayer } from '../../features/learning/QuizPlayer';
import { asArray, idOf } from '../../lib/normalize';

const TITLE_KEYS: Record<string, string> = {
  'daily-listening': 'games.dailyListening',
  'sentence-builder': 'games.sentenceBuilder',
  'word-match': 'games.wordMatch',
  'vocab-challenge': 'games.vocabChallenge',
  'grammar-battle': 'games.grammarBattle',
};

export default function GameScreenRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ type: string }>();
  const type = String(params.type ?? 'daily-listening') as GameType;
  const query = useQuery({
    queryKey: ['ec', 'game', type],
    queryFn: () => startGame(type),
  });
  const questions = asArray(query.data, 'questions', 'items', 'pairs', 'words');
  return (
    <GameScreen title={t(TITLE_KEYS[type] ?? 'games.title')} testID={`game-screen-${type}`}>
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
              gameType: type,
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
