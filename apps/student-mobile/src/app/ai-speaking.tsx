import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  GradientFill,
  ProgressRing,
  Screen,
  textStyles,
} from '../components/design/ui';
import { colors, shadow } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import { haptics } from '../components/design/haptics';
import { getAiQuota, scorePronunciation } from '../features/ai/api';
import { createAudioRecorder, speakText, type AudioRecorder } from '../lib/device';
import { asRecord, pickNum, pickStr } from '../lib/normalize';

/** AI luyện nói: nghe mẫu, ghi âm, gửi chấm phát âm. */
export default function AiSpeakingScreen() {
  const { t } = useTranslation();
  const [text, setText] = useState('Hello, my name is Anna. I love learning English every day.');
  const [recording, setRecording] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const recorder = useRef<AudioRecorder>(createAudioRecorder());
  const [pulse] = useState(() => new Animated.Value(0));
  const quota = useQuery({ queryKey: ['ec', 'ai-quota'], queryFn: getAiQuota });
  const score = useMutation({
    mutationFn: () => scorePronunciation({ text, audioUri, durationMs }),
  });
  const result = asRecord(score.data);
  const scoreValue = pickNum(result, ['score', 'overallScore', 'pronunciationScore']);

  useEffect(() => {
    if (!recording) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, recording]);

  const toggleRecord = async () => {
    haptics.tap();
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
    <Screen title={t('ai.speaking')} subtitle={t('ai.speakingDesc')} showBack testID="ai-speaking-screen">
      <FadeIn>
        <Card gradient="pink" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={82} mood="cheer" variant="pink" accessory="headphones" float />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>{t('ai.speaking')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 19 }}>
                {t('ai.speakingDesc')}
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

      <Field label={t('ai.prompt')} value={text} onChangeText={setText} multiline icon="message" />
      <GhostButton
        title={t('quiz.tapToListen')}
        icon="volume"
        onPress={() => speakText(text)}
      />

      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <View>
          {recording ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.recordPulse,
                {
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.05] }),
                  transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
                },
              ]}
            />
          ) : null}
          <Pressable
            onPress={() => void toggleRecord()}
            accessibilityRole="button"
            accessibilityLabel={recording ? t('ai.stopRecord') : t('ai.record')}
            accessibilityState={{ selected: recording }}
            testID="record-button"
            style={({ pressed }) => [
              styles.recordBtn,
              shadow.glow(recording ? colors.coralDark : colors.violetDark),
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
          >
            <GradientFill name={recording ? 'coral' : 'violet'} radius={999} />
            <Icon name={recording ? 'x' : 'mic'} size={42} color="#FFFFFF" />
          </Pressable>
        </View>
        <Text style={[textStyles.body, { fontWeight: '800' }]}>
          {recording ? t('ai.recording') : t('ai.tapRecord')}
        </Text>
        {durationMs && !recording ? (
          <Chip label={`${Math.round(durationMs / 1000)}s`} icon="timer" color={colors.teal} />
        ) : null}
        {recording ? (
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            {[14, 26, 38, 26, 14, 30, 18].map((h, i) => (
              <Animated.View
                key={i}
                style={{
                  width: 5,
                  height: h,
                  borderRadius: 3,
                  backgroundColor: colors.coral,
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
                }}
              />
            ))}
          </View>
        ) : null}
      </View>

      <GradientButton
        title={t('ai.sendForScore')}
        icon="sparkles"
        gradient="pink"
        loading={score.isPending}
        disabled={!text.trim() || recording}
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
              <ProgressRing percent={scoreValue} size={88} stroke={10} color={colors.green}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 20 }}>{scoreValue}</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={textStyles.h3}>{t('ai.feedback')}</Text>
                <Text style={textStyles.body}>
                  {pickStr(result, ['result', 'feedback', 'message', 'transcript', 'suggestion'])}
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

const styles = StyleSheet.create({
  recordBtn: {
    width: 104,
    height: 104,
    borderRadius: 52,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  recordPulse: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 3,
    borderColor: colors.coral,
  },
});
