import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  NightBackdrop,
  ProgressBar,
  Screen,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { haptics } from '../components/design/haptics';
import { answerPlacement, startPlacement } from '../features/study/api';
import {
  QuestionBody,
  answerPayloadJson,
  emptyAnswer,
  isAnswerReady,
  type AnswerState,
} from '../features/learning/QuizPlayer';
import { parseOptions, questionKind } from '../features/learning/answers';
import { asRecord, idOf, pickBool, pickNum, pickStr, type AnyRecord } from '../lib/normalize';

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Kiểm tra trình độ thích ứng 10 câu: đúng tăng cấp CEFR, sai giảm cấp (backend). */
export default function PlacementScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [question, setQuestion] = useState<AnyRecord | null>(null);
  const [answered, setAnswered] = useState(0);
  const [level, setLevel] = useState('A2');
  const [result, setResult] = useState<AnyRecord | null>(null);
  const [state, setState] = useState<AnswerState>(emptyAnswer);
  const [error, setError] = useState<string | null>(null);

  const applyResponse = (data: AnyRecord) => {
    setAttemptId(pickStr(data, ['attemptId', 'id']));
    setAnswered(pickNum(data, ['answeredCount']));
    setLevel(pickStr(data, ['currentLevel'], 'A2'));
    if (pickBool(data, ['finished']) || pickStr(data, ['cefrResult'])) {
      setResult(data);
      setQuestion(null);
      haptics.reward();
    } else {
      setQuestion(asRecord(data.question));
      setState(emptyAnswer);
    }
  };

  const start = useMutation({
    mutationFn: startPlacement,
    onSuccess: (data) => {
      setResult(null);
      setError(null);
      applyResponse(asRecord(data));
    },
    onError: () => setError(t('common.failed')),
  });

  const answer = useMutation({
    mutationFn: () => {
      if (!attemptId || !question) throw new Error('no question');
      const options = parseOptions(question, i18n.language);
      return answerPlacement(
        attemptId,
        idOf(question),
        answerPayloadJson(questionKind(question), state, options.length > 0),
      );
    },
    onSuccess: (data) => applyResponse(asRecord(data)),
    onError: () => setError(t('common.failed')),
  });

  if (!attemptId && !result) {
    return (
      <Screen title={t('study.placement')} showBack testID="placement-screen">
        <FadeIn>
          <Card gradient="teal" style={{ alignItems: 'center', paddingVertical: 26 }}>
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Mascot size={120} mood="think" variant="teal" accessory="star" float />
              <Text style={[textStyles.h1, { textAlign: 'center' }]}>{t('study.placement')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.92)', textAlign: 'center', lineHeight: 21, maxWidth: 300 }}>
                {t('study.placementDesc')}
              </Text>
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{t('study.placementIntro')}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                {CEFR.map((c) => (
                  <Chip key={c} label={c} color={colors.primary} filled={c === 'A2'} />
                ))}
              </View>
            </View>
          </Card>
        </FadeIn>
        {error ? <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>{error}</Text> : null}
        <GradientButton
          title={t('common.start')}
          icon="rocket"
          gradient="teal"
          loading={start.isPending}
          onPress={() => start.mutate()}
          testID="placement-start"
        />
      </Screen>
    );
  }

  if (result) {
    const cefr = pickStr(result, ['cefrResult', 'level', 'currentLevel']);
    return (
      <Screen title={t('study.placementResult')} showBack testID="placement-screen">
        <FadeIn>
          <Card gradient="hero" style={{ alignItems: 'center', paddingVertical: 26 }}>
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Mascot size={118} mood="cheer" accessory="crown" float />
              <Text style={[textStyles.h1, { textAlign: 'center' }]}>{t('study.placementResult')}</Text>
              <View style={styles.cefrBadge}>
                <Text style={styles.cefrText}>{cefr || 'A2'}</Text>
              </View>
              {pickNum(result, ['score']) ? (
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                  {t('quiz.score')}: {pickNum(result, ['score'])}
                </Text>
              ) : null}
              {pickStr(result, ['recommendedCourseName']) ? (
                <Text style={{ color: 'rgba(255,255,255,0.92)', textAlign: 'center' }}>
                  {t('study.placementRecommended')}: {pickStr(result, ['recommendedCourseName'])}
                </Text>
              ) : null}
            </View>
          </Card>
        </FadeIn>
        <GradientButton
          title={t('common.viewPath')}
          icon="map"
          onPress={() => router.replace('/(tabs)/path' as never)}
        />
        <GhostButton title={t('common.playAgain')} icon="refresh" loading={start.isPending} onPress={() => start.mutate()} />
      </Screen>
    );
  }

  const options = question ? parseOptions(question, i18n.language) : [];
  const ready = question ? isAnswerReady(questionKind(question), state, options) : false;

  return (
    <View style={styles.root}>
      <NightBackdrop />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <GhostButton title={t('common.exit')} icon="x" onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <ProgressBar percent={(answered / 10) * 100} height={13} gradient="teal" />
          </View>
          <Chip label={`${answered}/10`} icon="flag" color={colors.teal} />
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {CEFR.map((c) => (
            <Chip key={c} label={c} color={colors.teal} filled={c === level} />
          ))}
          <Text style={[textStyles.muted, { alignSelf: 'center' }]}>
            {t('study.placementLevel')}: {level}
          </Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
          {question ? (
            <FadeIn key={idOf(question)}>
              <QuestionBody question={question} state={state} onChange={setState} disabled={answer.isPending} />
            </FadeIn>
          ) : null}
          {error ? (
            <Text style={{ color: colors.coral, fontWeight: '800', marginTop: 12 }}>{error}</Text>
          ) : null}
        </ScrollView>
        <GradientButton
          title={t('quiz.check')}
          icon="check"
          gradient="teal"
          disabled={!ready}
          loading={answer.isPending}
          onPress={() => answer.mutate()}
          testID="placement-check"
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
          <Icon name="sparkles" size={15} color={colors.amber} />
          <Text style={textStyles.small}>{t('study.placementIntro')}</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 14 },
  cefrBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 30,
    paddingVertical: 12,
  },
  cefrText: { color: colors.primaryDark, fontSize: 38, fontWeight: '900', letterSpacing: 1 },
});
