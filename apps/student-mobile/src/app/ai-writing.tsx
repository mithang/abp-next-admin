import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GradientButton,
  ProgressRing,
  Screen,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import { getAiQuota, scoreWriting } from '../features/ai/api';
import { asRecord, pickNum, pickStr } from '../lib/normalize';

/** AI luyện viết: đề bài, đếm từ, chấm điểm + gợi ý sửa. */
export default function AiWritingScreen() {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState('Write about your favourite hobby.');
  const [text, setText] = useState('');
  const quota = useQuery({ queryKey: ['ec', 'ai-quota'], queryFn: getAiQuota });
  const score = useMutation({ mutationFn: () => scoreWriting({ prompt, text }) });
  const result = asRecord(score.data);
  const scoreValue = pickNum(result, ['score', 'overallScore', 'bandScore']);
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <Screen title={t('ai.writing')} subtitle={t('ai.writingDesc')} showBack testID="ai-writing-screen">
      <FadeIn>
        <Card gradient="teal" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={82} mood="think" variant="teal" accessory="leaf" float />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>{t('ai.writing')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 19 }}>
                {t('ai.writingDesc')}
              </Text>
              {quota.data ? (
                <Chip
                  label={`${t('ai.quotaLeft')}: ${pickNum(asRecord(quota.data), ['remaining', 'quotaRemaining', 'left'])}`}
                  icon="sparkles"
                  color={colors.violet}
                  filled
                />
              ) : null}
            </View>
          </View>
        </Card>
      </FadeIn>

      <Field label={t('ai.prompt')} value={prompt} onChangeText={setPrompt} icon="flag" />
      <View style={{ gap: 8 }}>
        <Field
          label={t('quiz.yourAnswer')}
          value={text}
          onChangeText={setText}
          placeholder={t('ai.writePlaceholder')}
          multiline
          icon="pen"
        />
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Chip label={`${wordCount} ${t('ai.wordCount')}`} icon="pen" color={colors.teal} />
        </View>
      </View>

      <GradientButton
        title={t('ai.sendForScore')}
        icon="sparkles"
        gradient="teal"
        loading={score.isPending}
        disabled={!text.trim()}
        onPress={() => score.mutate()}
      />
      {score.isError ? (
        <Card accent="rgba(255,176,32,0.55)">
          <View style={{ flexDirection: 'row', gap: 11, alignItems: 'center' }}>
            <Mascot size={54} mood="think" variant="amber" />
            <Text style={[textStyles.body, { flex: 1 }]}>{t('ai.notConfigured')}</Text>
          </View>
        </Card>
      ) : null}
      {score.isSuccess ? (
        <FadeIn>
          <Card accent="rgba(46,213,115,0.55)">
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <ProgressRing percent={scoreValue} size={88} stroke={10} color={colors.teal}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 20 }}>{scoreValue}</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={textStyles.h3}>{t('ai.feedback')}</Text>
                <Text style={textStyles.body}>
                  {pickStr(result, ['result', 'feedback', 'message', 'correctedText', 'suggestion'])}
                </Text>
              </View>
              <Mascot size={60} mood={scoreValue >= 70 ? 'cheer' : 'happy'} variant="teal" />
            </View>
          </Card>
        </FadeIn>
      ) : null}
    </Screen>
  );
}
