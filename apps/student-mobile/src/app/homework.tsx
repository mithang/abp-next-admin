import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, QueryState } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { getHomeworks, submitHomework } from '../features/study/api';
import { asArray, formatDate, idOf, pickStr, titleOf } from '../lib/normalize';

export default function HomeworkScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey: ['ec', 'homeworks'], queryFn: getHomeworks });
  const submit = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) => submitHomework(id, answer),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['ec', 'homeworks'] }),
  });
  const items = asArray(query.data, 'items', 'homeworks');
  return (
    <GameScreen title={`📝 ${t('study.homework')}`} testID="homework-screen">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('study.homeworkEmpty')}
        onRetry={() => void query.refetch()}
      >
        <VStack space="md">
          {items.map((hw, i) => {
            const id = idOf(hw);
            const status = pickStr(hw, ['status', 'submissionStatus']);
            return (
              <GameCard key={id || i}>
                <Text className="text-base font-bold">{titleOf(hw, `${t('study.homework')} ${i + 1}`)}</Text>
                {pickStr(hw, ['description', 'content', 'instruction']) ? (
                  <Text className="text-muted-foreground">{pickStr(hw, ['description', 'content', 'instruction'])}</Text>
                ) : null}
                <Text className="text-sm text-muted-foreground">
                  {pickStr(hw, ['dueDate', 'deadline']) ? `⏰ ${formatDate(pickStr(hw, ['dueDate', 'deadline']), i18n.language)}` : ''}
                  {status ? ` • ${status}` : ''}
                  {pickStr(hw, ['score', 'grade']) ? ` • ${t('quiz.score')}: ${pickStr(hw, ['score', 'grade'])}` : ''}
                </Text>
                <AppInput
                  label={t('quiz.yourAnswer')}
                  value={answers[id] ?? pickStr(hw, ['myAnswer', 'submittedAnswer'])}
                  onChangeText={(v) => setAnswers((a) => ({ ...a, [id]: v }))}
                  placeholder={t('study.answerPlaceholder')}
                  multiline
                />
                <AppButton
                  title={t('study.submitHomework')}
                  loading={submit.isPending}
                  disabled={!(answers[id] ?? '').trim()}
                  onPress={() => submit.mutate({ id, answer: answers[id] ?? '' })}
                />
              </GameCard>
            );
          })}
          {submit.isSuccess ? <Text>✅ {t('common.success')}</Text> : null}
          {submit.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
