import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { QueryState, Screen } from '../../components/design/ui';
import { startGame, submitAttempt, type GameType } from '../../features/learning/api';
import { QuizPlayer } from '../../features/learning/QuizPlayer';
import { asArray, pickBool, pickNum, pickStr } from '../../lib/normalize';
import { GAMES } from '../../lib/model';

/** Màn chơi thật của 5 game: HUD điểm/combo/giờ riêng từng game, nộp attempt thật. */
export default function GameScreenRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ type: string }>();
  const type = String(params.type ?? 'daily-listening') as GameType;
  const meta = GAMES.find((g) => g.type === type);
  const query = useQuery({
    queryKey: ['ec', 'game', type],
    queryFn: () => startGame(type),
    staleTime: 0,
    gcTime: 0,
  });
  const questions = asArray(query.data, 'questions', 'items', 'pairs', 'words');
  const attemptId = pickStr(query.data ?? {}, ['attemptId', 'id']);

  if (query.isLoading || query.isError) {
    return (
      <Screen title={t(meta?.titleKey ?? 'games.title')} showBack testID={`game-screen-${type}`}>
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
      secondsPerQuestion={meta?.secondsPerQuestion ?? 0}
      gameHud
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
