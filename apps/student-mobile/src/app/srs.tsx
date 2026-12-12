import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  EmptyState,
  FadeIn,
  GhostButton,
  GradientButton,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors, radius, shadow } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { haptics } from '../components/design/haptics';
import { getSrsQueue, getVocabulary, reviewSrs } from '../features/learning/api';
import { asArray, idOf, pickNum, pickStr } from '../lib/normalize';
import { speakText } from '../lib/device';

/** Ôn từ vựng SRS: thẻ lật 3D, chấm FSRS 1/3/4, danh sách từ vựng. */
export default function SrsScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [flip] = useState(() => new Animated.Value(0));
  const queue = useQuery({ queryKey: ['ec', 'srs'], queryFn: getSrsQueue });
  const vocab = useQuery({ queryKey: ['ec', 'vocabulary'], queryFn: getVocabulary });
  const review = useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: number }) => reviewSrs(id, rating),
    onSuccess: () => {
      setFlipped(false);
      flip.setValue(0);
      setIndex((i) => i + 1);
      void qc.invalidateQueries({ queryKey: ['ec', 'srs'] });
    },
  });
  const cards = asArray(queue.data, 'cards', 'items');
  const card = cards[index];
  const vocabItems = asArray(vocab.data, 'items', 'words');

  useEffect(() => {
    Animated.spring(flip, {
      toValue: flipped ? 1 : 0,
      friction: 9,
      tension: 55,
      useNativeDriver: true,
    }).start();
  }, [flip, flipped]);

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const word = card ? pickStr(card, ['front', 'word', 'term', 'questionText', 'text']) : '';
  const meaning = card ? pickStr(card, ['back', 'meaning', 'translation', 'definition', 'answer']) : '';

  return (
    <Screen
      title={t('study.srs')}
      subtitle={t('study.srsTapFlip')}
      showBack
      testID="srs-screen"
      refreshing={queue.isRefetching}
      onRefresh={() => void queue.refetch()}
    >
      <QueryState
        isLoading={queue.isLoading}
        isError={queue.isError}
        error={queue.error}
        onRetry={() => void queue.refetch()}
      >
        {!card ? (
          <EmptyState message={t('study.srsEmpty')} mood="cheer" />
        ) : (
          <View style={{ gap: 15 }}>
            <View style={{ gap: 7 }}>
              <ProgressBar percent={(index / Math.max(1, cards.length)) * 100} gradient="violet" />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={textStyles.muted}>
                  {index + 1}/{cards.length}
                </Text>
                <Chip
                  label={`${t('common.due')}: ${pickNum(card, ['reps'])} · ${pickStr(card, ['state'])}`}
                  icon="refresh"
                  color={colors.violet}
                />
              </View>
            </View>

            <Pressable
              onPress={() => {
                haptics.tap();
                setFlipped((f) => !f);
              }}
              accessibilityRole="button"
              accessibilityLabel={flipped ? meaning : word}
              testID="srs-card"
              style={styles.cardWrap}
            >
              <Animated.View
                style={[styles.face, { transform: [{ perspective: 900 }, { rotateY: frontRotate }] }]}
              >
                <Card gradient="violet" style={styles.faceCard}>
                  <View style={{ alignItems: 'center', gap: 12 }}>
                    <Mascot size={72} mood="think" variant="violet" />
                    <Text style={styles.word}>{word}</Text>
                    {pickStr(card, ['pronunciation', 'phonetic']) ? (
                      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 16 }}>
                        /{pickStr(card, ['pronunciation', 'phonetic'])}/
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={() => speakText(word)}
                      accessibilityRole="button"
                      accessibilityLabel={t('quiz.tapToListen')}
                      style={styles.speakBtn}
                    >
                      <Icon name="volume" size={20} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>{t('quiz.tapToListen')}</Text>
                    </Pressable>
                    <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>{t('study.srsTapFlip')}</Text>
                  </View>
                </Card>
              </Animated.View>
              <Animated.View
                style={[styles.face, styles.faceBack, { transform: [{ perspective: 900 }, { rotateY: backRotate }] }]}
              >
                <Card gradient="teal" style={styles.faceCard}>
                  <View style={{ alignItems: 'center', gap: 12 }}>
                    <Mascot size={72} mood="cheer" variant="teal" />
                    <Text style={[styles.word, { fontSize: 30 }]}>{meaning}</Text>
                    {pickStr(card, ['example', 'exampleSentence']) ? (
                      <Text style={{ color: 'rgba(255,255,255,0.92)', textAlign: 'center', fontSize: 15, lineHeight: 21 }}>
                        “{pickStr(card, ['example', 'exampleSentence'])}”
                      </Text>
                    ) : null}
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>{word}</Text>
                  </View>
                </Card>
              </Animated.View>
            </Pressable>

            {flipped ? (
              <FadeIn>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <GhostButton
                      title={t('study.again')}
                      icon="refresh"
                      danger
                      loading={review.isPending}
                      onPress={() => review.mutate({ id: idOf(card), rating: 1 })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <GradientButton
                      title={t('study.good')}
                      icon="check"
                      gradient="green"
                      loading={review.isPending}
                      onPress={() => review.mutate({ id: idOf(card), rating: 3 })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <GradientButton
                      title={t('study.easy')}
                      icon="rocket"
                      gradient="amber"
                      loading={review.isPending}
                      onPress={() => review.mutate({ id: idOf(card), rating: 4 })}
                    />
                  </View>
                </View>
              </FadeIn>
            ) : (
              <GradientButton title={t('study.showAnswer')} icon="eye" gradient="violet" onPress={() => setFlipped(true)} />
            )}
            {review.isError ? (
              <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>
                {t('common.failed')}
              </Text>
            ) : null}
          </View>
        )}
      </QueryState>

      {vocabItems.length ? (
        <>
          <SectionHeader title={t('study.vocabulary')} icon="book" />
          <View style={{ gap: 10 }}>
            {vocabItems.slice(0, 20).map((v, i) => (
              <Card key={idOf(v) || i} style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', gap: 11, alignItems: 'center' }}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={textStyles.h3}>
                      {pickStr(v, ['word', 'term', 'text'])}
                      {pickStr(v, ['pronunciation']) ? (
                        <Text style={textStyles.muted}>  /{pickStr(v, ['pronunciation'])}/</Text>
                      ) : null}
                    </Text>
                    <Text style={textStyles.muted}>
                      {pickStr(v, ['meaningVi', 'meaning', 'translation', 'definition'])}
                    </Text>
                    {pickStr(v, ['example']) ? (
                      <Text style={[textStyles.small, { fontStyle: 'italic' }]}>“{pickStr(v, ['example'])}”</Text>
                    ) : null}
                  </View>
                  {pickStr(v, ['cefrLevel']) ? (
                    <Chip label={pickStr(v, ['cefrLevel'])} color={colors.primary} />
                  ) : null}
                  <Pressable
                    onPress={() => speakText(pickStr(v, ['word', 'term', 'text']))}
                    accessibilityRole="button"
                    accessibilityLabel={t('quiz.tapToListen')}
                    style={styles.miniSpeak}
                  >
                    <Icon name="volume" size={18} color={colors.primary} />
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardWrap: { minHeight: 340 },
  face: { backfaceVisibility: 'hidden' },
  faceBack: { position: 'absolute', top: 0, left: 0, right: 0 },
  faceCard: { minHeight: 340, justifyContent: 'center', padding: 22, borderRadius: radius.xxl, ...shadow.card },
  word: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', textAlign: 'center', letterSpacing: -0.4 },
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 46,
    backgroundColor: 'rgba(6,10,24,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.pill,
    paddingHorizontal: 16,
  },
  miniSpeak: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface3,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
});
