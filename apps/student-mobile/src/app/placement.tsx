import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { answerPlacement, getPlacementResult, startPlacement } from '../features/study/api';
import { QuizPlayer } from '../features/learning/QuizPlayer';
import { asArray, asRecord, idOf, pickStr } from '../lib/normalize';

export default function PlacementScreen() {
  const { t } = useTranslation();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ReturnType<typeof asArray>>([]);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const start = useMutation({
    mutationFn: startPlacement,
    onSuccess: (data) => {
      const rec = asRecord(data);
      setSessionId(pickStr(rec, ['id', 'placementId', 'sessionId', 'attemptId']));
      setQuestions(asArray(data, 'questions', 'items'));
      setResult(null);
    },
  });

  return (
    <GameScreen title={`🎯 ${t('study.placement')}`} testID="placement-screen">
      {!sessionId ? (
        <VStack space="md">
          <Mascot emoji="🎯" size={64} />
          <Text className="text-center text-base">{t('study.placementDesc')}</Text>
          <AppButton title={`🚀 ${t('common.start')}`} loading={start.isPending} onPress={() => start.mutate()} />
          {start.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
        </VStack>
      ) : result ? (
        <GameCard accent="#22C55E">
          <Text className="text-center text-5xl">🎓</Text>
          <Heading size="lg" className="text-center">{t('study.placementResult')}</Heading>
          <Text className="text-center text-xl font-bold">
            {pickStr(result, ['level', 'cefrLevel', 'recommendedLevel', 'stageName', 'result'])}
          </Text>
          <Text className="text-center text-muted-foreground">
            {pickStr(result, ['score', 'message', 'description', 'recommendation'])}
          </Text>
        </GameCard>
      ) : (
        <QuizPlayer
          questions={questions}
          onAnswer={async (q, answer) => {
            const r = await answerPlacement(sessionId, idOf(q), answer);
            const rec = asRecord(r);
            // Backend thích ứng có thể trả câu tiếp theo
            const next = asArray(r, 'questions', 'nextQuestions');
            if (next.length) setQuestions((prev) => [...prev, ...next]);
            return rec;
          }}
          onFinish={() => {
            void getPlacementResult(sessionId)
              .then((r) => setResult(asRecord(r)))
              .catch(() => setResult({}));
          }}
        />
      )}
    </GameScreen>
  );
}
