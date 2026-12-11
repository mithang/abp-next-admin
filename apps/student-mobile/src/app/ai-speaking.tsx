import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { getAiQuota, scorePronunciation } from '../features/ai/api';
import { createAudioRecorder, type AudioRecorder } from '../lib/device';
import { asRecord, pickNum, pickStr } from '../lib/normalize';

export default function AiSpeakingScreen() {
  const { t } = useTranslation();
  const [text, setText] = useState('Hello, my name is Anna. I love learning English every day.');
  const [recording, setRecording] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const recorder = useRef<AudioRecorder>(createAudioRecorder());
  const quota = useQuery({ queryKey: ['ec', 'ai-quota'], queryFn: getAiQuota });
  const score = useMutation({
    mutationFn: () => scorePronunciation({ text, audioUri, durationMs }),
  });
  const result = asRecord(score.data);

  const toggleRecord = async () => {
    try {
      if (!recording) {
        await recorder.current.start();
        setRecording(true);
      } else {
        const r = await recorder.current.stop();
        setAudioUri(r.uri);
        setDurationMs(r.durationMs);
        setRecording(false);
      }
    } catch {
      setRecording(false);
    }
  };

  return (
    <GameScreen title={`🎤 ${t('ai.speaking')}`} testID="ai-speaking-screen">
      <VStack space="md">
        <Mascot emoji="🎤" size={56} />
        <Text className="text-center text-muted-foreground">{t('ai.speakingDesc')}</Text>
        {quota.data ? (
          <Text className="text-center">
            {t('ai.quota')}: {pickNum(asRecord(quota.data), ['remaining', 'quotaRemaining', 'left'])}
          </Text>
        ) : null}
        <AppInput label={t('ai.prompt')} value={text} onChangeText={setText} multiline />
        <AppButton
          title={recording ? `⏹️ ${t('ai.stopRecord')}` : `🔴 ${t('ai.record')}`}
          variant={recording ? 'solid' : 'outline'}
          onPress={() => void toggleRecord()}
        />
        {durationMs ? <Text className="text-center">⏱️ {Math.round(durationMs / 1000)}s</Text> : null}
        <AppButton title={`🤖 ${t('ai.sendForScore')}`} loading={score.isPending} onPress={() => score.mutate()} />
        {score.isError ? (
          <GameCard accent="#F59E0B"><Text>{t('ai.notConfigured')}</Text></GameCard>
        ) : null}
        {score.isSuccess ? (
          <GameCard accent="#22C55E">
            <Heading size="md">{t('ai.feedback')}</Heading>
            <Text className="text-2xl font-bold">
              {pickStr(result, ['score', 'overallScore', 'pronunciationScore'])}
            </Text>
            <Text>{pickStr(result, ['feedback', 'message', 'transcript', 'suggestion'])}</Text>
          </GameCard>
        ) : null}
      </VStack>
    </GameScreen>
  );
}
