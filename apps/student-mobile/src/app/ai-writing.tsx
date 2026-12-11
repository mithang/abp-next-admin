import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { getAiQuota, scoreWriting } from '../features/ai/api';
import { asRecord, pickNum, pickStr } from '../lib/normalize';

export default function AiWritingScreen() {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState('Write about your favourite hobby.');
  const [text, setText] = useState('');
  const quota = useQuery({ queryKey: ['ec', 'ai-quota'], queryFn: getAiQuota });
  const score = useMutation({ mutationFn: () => scoreWriting({ prompt, text }) });
  const result = asRecord(score.data);
  return (
    <GameScreen title={`✍️ ${t('ai.writing')}`} testID="ai-writing-screen">
      <VStack space="md">
        <Mascot emoji="✍️" size={56} />
        <Text className="text-center text-muted-foreground">{t('ai.writingDesc')}</Text>
        {quota.data ? (
          <Text className="text-center">
            {t('ai.quota')}: {pickNum(asRecord(quota.data), ['remaining', 'quotaRemaining', 'left'])}
          </Text>
        ) : null}
        <AppInput label={t('ai.prompt')} value={prompt} onChangeText={setPrompt} />
        <AppInput
          label={t('quiz.yourAnswer')}
          value={text}
          onChangeText={setText}
          placeholder={t('ai.writePlaceholder')}
          multiline
        />
        <AppButton
          title={`🤖 ${t('ai.sendForScore')}`}
          loading={score.isPending}
          disabled={!text.trim()}
          onPress={() => score.mutate()}
        />
        {score.isError ? (
          <GameCard accent="#F59E0B"><Text>{t('ai.notConfigured')}</Text></GameCard>
        ) : null}
        {score.isSuccess ? (
          <GameCard accent="#22C55E">
            <Heading size="md">{t('ai.feedback')}</Heading>
            <Text className="text-2xl font-bold">{pickStr(result, ['score', 'overallScore', 'bandScore'])}</Text>
            <Text>{pickStr(result, ['feedback', 'message', 'correctedText', 'suggestion'])}</Text>
          </GameCard>
        ) : null}
      </VStack>
    </GameScreen>
  );
}
