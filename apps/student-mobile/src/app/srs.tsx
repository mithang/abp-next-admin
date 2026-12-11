import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, ProgressBar, QueryState } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { getSrsQueue, getVocabulary, reviewSrs } from '../features/learning/api';
import { asArray, idOf, pickStr } from '../lib/normalize';

export default function SrsScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const queue = useQuery({ queryKey: ['ec', 'srs'], queryFn: getSrsQueue });
  const vocab = useQuery({ queryKey: ['ec', 'vocabulary'], queryFn: getVocabulary });
  const review = useMutation({
    mutationFn: ({ id, grade }: { id: string; grade: number }) => reviewSrs(id, grade),
    onSuccess: () => {
      setShowAnswer(false);
      setIndex((i) => i + 1);
      void qc.invalidateQueries({ queryKey: ['ec', 'srs'] });
    },
  });
  const cards = asArray(queue.data, 'cards', 'items');
  const card = cards[index];
  const vocabItems = asArray(vocab.data, 'items', 'words');

  return (
    <GameScreen title={`🃏 ${t('study.srs')}`} testID="srs-screen">
      <QueryState
        isLoading={queue.isLoading}
        isError={queue.isError}
        error={queue.error}
        onRetry={() => void queue.refetch()}
      >
        {!card ? (
          <GameCard accent="#22C55E">
            <Text className="text-center text-4xl">🎉</Text>
            <Text className="text-center text-base font-bold">{t('study.srsEmpty')}</Text>
          </GameCard>
        ) : (
          <VStack space="md">
            <ProgressBar percent={(index / Math.max(1, cards.length)) * 100} />
            <Text className="text-muted-foreground">{index + 1}/{cards.length}</Text>
            <GameCard accent="#A78BFA">
              <Heading size="xl" className="text-center">
                {pickStr(card, ['word', 'front', 'term', 'questionText', 'text'])}
              </Heading>
              {pickStr(card, ['pronunciation', 'phonetic']) ? (
                <Text className="text-center text-muted-foreground">/{pickStr(card, ['pronunciation', 'phonetic'])}/</Text>
              ) : null}
              {showAnswer ? (
                <VStack space="xs">
                  <Text className="text-center text-lg font-bold">
                    {pickStr(card, ['meaning', 'back', 'translation', 'definition', 'answer'])}
                  </Text>
                  {pickStr(card, ['example', 'exampleSentence']) ? (
                    <Text className="text-center text-muted-foreground">{pickStr(card, ['example', 'exampleSentence'])}</Text>
                  ) : null}
                </VStack>
              ) : (
                <AppButton title={t('study.showAnswer')} variant="outline" onPress={() => setShowAnswer(true)} />
              )}
            </GameCard>
            {showAnswer ? (
              <View className="flex-row gap-2">
                <View className="flex-1"><AppButton title={`😖 ${t('study.again')}`} action="negative" loading={review.isPending} onPress={() => review.mutate({ id: idOf(card), grade: 1 })} /></View>
                <View className="flex-1"><AppButton title={`😊 ${t('study.good')}`} loading={review.isPending} onPress={() => review.mutate({ id: idOf(card), grade: 3 })} /></View>
                <View className="flex-1"><AppButton title={`🚀 ${t('study.easy')}`} variant="outline" loading={review.isPending} onPress={() => review.mutate({ id: idOf(card), grade: 4 })} /></View>
              </View>
            ) : null}
            {review.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
          </VStack>
        )}
      </QueryState>
      {vocabItems.length ? (
        <VStack space="sm">
          <Heading size="md">📚 {t('study.vocabulary')}</Heading>
          {vocabItems.slice(0, 20).map((v, i) => (
            <GameCard key={idOf(v) || i}>
              <Text className="font-bold">{pickStr(v, ['word', 'term', 'text'])}</Text>
              <Text className="text-muted-foreground">{pickStr(v, ['meaning', 'translation', 'definition'])}</Text>
            </GameCard>
          ))}
        </VStack>
      ) : null}
    </GameScreen>
  );
}
