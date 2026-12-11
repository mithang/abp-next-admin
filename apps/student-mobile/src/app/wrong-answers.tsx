import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, QueryState } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { getWrongAnswers, practiceWrongAnswers, submitAttempt } from '../features/learning/api';
import { QuizPlayer, questionText } from '../features/learning/QuizPlayer';
import { asArray, idOf, pickStr } from '../lib/normalize';

export default function WrongAnswersScreen() {
  const { t } = useTranslation();
  const [practicing, setPracticing] = useState(false);
  const query = useQuery({ queryKey: ['ec', 'wrong-answers'], queryFn: getWrongAnswers });
  const practice = useMutation({ mutationFn: practiceWrongAnswers });
  const items = asArray(query.data, 'items', 'questions');
  const practiceQuestions = asArray(practice.data, 'questions', 'items');

  return (
    <GameScreen title={`❌ ${t('study.wrongAnswers')}`} testID="wrong-answers-screen">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length && !practicing}
        emptyMessage={t('study.wrongEmpty')}
        onRetry={() => void query.refetch()}
      >
        {practicing ? (
          <QuizPlayer
            questions={practiceQuestions.length ? practiceQuestions : items}
            onAnswer={(q, answer) =>
              submitAttempt({ questionId: idOf(q), answer, selectedOptionId: answer })
            }
            onFinish={() => setPracticing(false)}
          />
        ) : (
          <VStack space="md">
            <AppButton
              title={`💪 ${t('study.practiceWrong')}`}
              loading={practice.isPending}
              onPress={() => practice.mutate(undefined, { onSettled: () => setPracticing(true) })}
            />
            {items.map((item, i) => (
              <GameCard key={idOf(item) || i} accent="#F87171">
                <Text className="text-base font-semibold">{questionText(item) || pickStr(item, ['word'], `#${i + 1}`)}</Text>
                {pickStr(item, ['yourAnswer', 'studentAnswer', 'wrongAnswer']) ? (
                  <Text className="text-destructive">✗ {pickStr(item, ['yourAnswer', 'studentAnswer', 'wrongAnswer'])}</Text>
                ) : null}
                {pickStr(item, ['correctAnswer', 'answer']) ? (
                  <Text>✓ {pickStr(item, ['correctAnswer', 'answer'])}</Text>
                ) : null}
                {pickStr(item, ['type', 'questionType', 'category']) ? (
                  <Text className="text-sm text-muted-foreground">{pickStr(item, ['type', 'questionType', 'category'])}</Text>
                ) : null}
              </GameCard>
            ))}
          </VStack>
        )}
      </QueryState>
    </GameScreen>
  );
}
