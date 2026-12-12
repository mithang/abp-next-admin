import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  Confetti,
  EmptyState,
  FadeIn,
  GhostButton,
  GradientButton,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  StarsRow,
  textStyles,
} from '../../components/design/ui';
import { colors, radius, type GradientName } from '../../components/design/theme';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { speakText } from '../../lib/device';
import { completeStory, getDailyStory, getStory, storyQueryKey } from './api';
import { StoryCover, StoryMeta } from './StoryCards';
import {
  allAnswered,
  answeredCount,
  assignBubbleSides,
  correctPercent,
  emptyAnswers,
  formatStoryScore,
  isNarratorRole,
  localizedQuestion,
  localizedStorySummary,
  localizedStoryTitle,
  nextRevealCount,
  parseCompleteResult,
  parseStoryDetail,
  readingProgress,
  roleColorIndexes,
  setAnswer,
  starsForResult,
  type StoryBubble,
  type StoryCompleteResult,
} from './stories';

type Phase = 'reading' | 'quiz' | 'result';

const ROLE_GRADIENTS: GradientName[] = ['primary', 'pink', 'teal', 'amber', 'violet', 'green'];
const ROLE_COLORS = [colors.primary, colors.pink, colors.teal, colors.amber, colors.violet, colors.green];
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Player truyện tương tác (B12): bong bóng thoại 2 phía theo vai hiện dần,
 * chạm nghe TTS pitch/rate theo vai, toggle dịch, từ vựng chạm nghe,
 * quiz hiểu bài cuối truyện rồi nhận điểm/XP/linh thạch.
 * storyId = 'daily' đọc truyện hôm nay qua GET stories/daily.
 */
export function StoryPlayer({ storyId }: { storyId: string }) {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: storyQueryKey(storyId),
    queryFn: () => (storyId === 'daily' ? getDailyStory() : getStory(storyId)),
    enabled: Boolean(storyId),
  });
  const story = useMemo(
    () => (query.data ? parseStoryDetail(query.data) : null),
    [query.data],
  );

  if (query.isLoading || query.isError || !story) {
    return (
      <Screen title={t('stories.title')} showBack testID="story-player-screen">
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        >
          <EmptyState title={t('stories.title')} message={t('stories.empty')} mood="sleep" />
        </QueryState>
      </Screen>
    );
  }

  // key theo id truyện: đổi truyện thì state đọc/quiz reset tự nhiên,
  // refetch cùng truyện (sau nộp bài) không làm mất kết quả đang xem.
  return <StoryPlayerInner key={story.id} story={story} />;
}

function StoryPlayerInner({ story }: { story: NonNullable<ReturnType<typeof parseStoryDetail>> }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [phase, setPhase] = useState<Phase>('reading');
  const [revealed, setRevealed] = useState(1);
  const [showTranslation, setShowTranslation] = useState(true);
  const [answers, setAnswers] = useState<number[]>(() => emptyAnswers(story.questions.length));
  const [result, setResult] = useState<StoryCompleteResult | null>(null);
  const [ttsNotice, setTtsNotice] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);

  const submitMut = useMutation({
    mutationFn: () => completeStory(story.id, answers),
    onSuccess: (data) => {
      setResult(parseCompleteResult(data));
      setSubmitFailed(false);
      setPhase('result');
      void qc.invalidateQueries({ queryKey: ['ec'] });
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    onError: () => setSubmitFailed(true),
  });

  const title = localizedStoryTitle(story, i18n.language);
  const summary = localizedStorySummary(story, i18n.language);
  const totalBubbles = story.script.length;
  const allRevealed = revealed >= totalBubbles;
  const sides = assignBubbleSides(story.script);
  const colorIndexes = roleColorIndexes(story.script);
  const canSubmit = allAnswered(answers, story.questions);
  const progress =
    phase === 'reading'
      ? readingProgress(revealed, totalBubbles)
      : phase === 'quiz'
        ? story.questions.length
          ? Math.round((answeredCount(answers) / story.questions.length) * 100)
          : 100
        : 100;

  const speakBubble = (bubble: StoryBubble) => {
    const ok = speakText(bubble.ttsText || bubble.textEn, {
      pitch: bubble.voicePitch,
      rate: bubble.voiceRate,
    });
    if (!ok) setTtsNotice(true);
  };

  const speakWord = (word: string) => {
    if (!speakText(word)) setTtsNotice(true);
  };

  const revealNext = () => {
    setRevealed((current) => nextRevealCount(current, totalBubbles));
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 90);
  };

  const readAgain = () => {
    setPhase('reading');
    setRevealed(1);
    setAnswers(emptyAnswers(story.questions.length));
    setResult(null);
    setSubmitFailed(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <Screen
      title={title}
      subtitle={
        phase === 'reading'
          ? t('stories.readingProgress', {
              current: Math.min(revealed, totalBubbles),
              total: totalBubbles,
            })
          : phase === 'quiz'
            ? t('stories.quizTitle')
            : t('stories.resultTitle')
      }
      showBack
      scroll={false}
      testID="story-player-screen"
      headerRight={
        <Pressable
          onPress={() => setShowTranslation((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ selected: showTranslation }}
          accessibilityLabel={showTranslation ? t('stories.hideTranslation') : t('stories.showTranslation')}
          testID="story-translation-toggle"
          style={({ pressed }) => [
            styles.translateBtn,
            showTranslation && styles.translateBtnActive,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Icon name="globe" size={17} color={showTranslation ? '#FFFFFF' : colors.muted} />
          <Text style={[styles.translateBtnText, showTranslation && { color: '#FFFFFF' }]}>
            {t('stories.translation')}
          </Text>
        </Pressable>
      }
    >
      <ProgressBar percent={progress} height={9} gradient="violet" />

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 14, paddingBottom: 18 }}
      >
        {/* Bìa + tóm tắt + thưởng */}
        <FadeIn>
          <Card gradient="hero" style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
              <StoryCover story={story} size={72} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {story.isDailyToday ? (
                    <Chip label={t('stories.dailyBadge')} icon="sun" color={colors.orange} filled />
                  ) : null}
                  {story.stage ? (
                    <Chip label={t(`stories.stage${story.stage}`)} icon="layers" color={colors.violet} filled />
                  ) : null}
                  {story.myCompleted ? (
                    <Chip label={t('stories.completed')} icon="check" color={colors.greenDark} filled />
                  ) : null}
                </View>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18, lineHeight: 23 }}>
                  {title}
                </Text>
                {summary ? (
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5, lineHeight: 19 }}>
                    {summary}
                  </Text>
                ) : null}
              </View>
              <Mascot size={60} mood="happy" variant="amber" float />
            </View>
            <StoryMeta story={story} light />
          </Card>
        </FadeIn>

        {ttsNotice ? (
          <Card accent="rgba(255,176,32,0.55)">
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon name="volume" size={20} color={colors.amber} />
              <Text style={[textStyles.body, { flex: 1 }]}>{t('stories.ttsUnavailable')}</Text>
              <Pressable
                onPress={() => setTtsNotice(false)}
                accessibilityRole="button"
                accessibilityLabel={t('common.cancel')}
                hitSlop={8}
              >
                <Icon name="x" size={18} color={colors.muted} />
              </Pressable>
            </View>
          </Card>
        ) : null}

        {phase === 'reading' ? (
          <>
            {/* Bong bóng thoại theo vai, hiện dần */}
            <View style={{ gap: 12 }}>
              {story.script.slice(0, revealed).map((bubble, i) => (
                <FadeIn key={i} delay={40}>
                  <StoryBubbleView
                    bubble={bubble}
                    side={sides[i]}
                    colorIndex={colorIndexes[i]}
                    showTranslation={showTranslation}
                    narratorLabel={t('stories.narrator')}
                    listenLabel={t('stories.listen')}
                    onSpeak={() => speakBubble(bubble)}
                    testID={`story-bubble-${i}`}
                  />
                </FadeIn>
              ))}
            </View>

            {/* Từ vựng chạm nghe khi đã đọc hết thoại */}
            {allRevealed && story.vocabulary.length ? (
              <>
                <SectionHeader title={t('stories.vocabulary')} icon="cards" />
                <Text style={textStyles.muted}>{t('stories.tapToListen')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {story.vocabulary.map((vocab, i) => (
                    <Pressable
                      key={`${vocab.word}-${i}`}
                      onPress={() => speakWord(vocab.word)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('stories.listen')}: ${vocab.word}`}
                      testID={`story-vocab-${vocab.word}`}
                      style={({ pressed }) => [styles.vocabCard, pressed && { transform: [{ scale: 0.97 }] }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
                          {vocab.word}
                        </Text>
                        <Icon name="volume" size={16} color={colors.teal} />
                      </View>
                      {vocab.phonetic ? (
                        <Text style={{ color: colors.teal, fontSize: 12.5 }}>{vocab.phonetic}</Text>
                      ) : null}
                      {vocab.meaningVi ? (
                        <Text style={textStyles.muted}>{vocab.meaningVi}</Text>
                      ) : null}
                      {vocab.exampleEn ? (
                        <Text style={[textStyles.small, { fontStyle: 'italic' }]} numberOfLines={2}>
                          {t('stories.vocabExample')}: {vocab.exampleEn}
                        </Text>
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}

        {phase === 'quiz' ? (
          <View style={{ gap: 14 }} testID="story-quiz">
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Mascot size={62} mood="think" variant="violet" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={textStyles.h2}>{t('stories.quizTitle')}</Text>
                <Text style={textStyles.muted}>{t('stories.quizSubtitle')}</Text>
              </View>
            </View>

            {story.questions.length ? (
              story.questions.map((question, qi) => (
                <Card key={qi}>
                  <Text style={textStyles.caption}>
                    {t('stories.questionOf', { current: qi + 1, total: story.questions.length }).toUpperCase()}
                  </Text>
                  <Text style={textStyles.h3}>{localizedQuestion(question, i18n.language)}</Text>
                  <View style={{ gap: 9 }}>
                    {question.options.map((option, oi) => {
                      const selected = answers[qi] === oi;
                      return (
                        <Pressable
                          key={oi}
                          onPress={() => setAnswers((prev) => setAnswer(prev, qi, oi))}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          accessibilityLabel={option}
                          testID={`story-option-${qi}-${oi}`}
                          style={({ pressed }) => [
                            styles.option,
                            selected && styles.optionSelected,
                            pressed && { opacity: 0.85 },
                          ]}
                        >
                          <View style={[styles.optionLetter, selected && styles.optionLetterSelected]}>
                            <Text style={[styles.optionLetterText, selected && { color: '#FFFFFF' }]}>
                              {OPTION_LETTERS[oi] ?? oi + 1}
                            </Text>
                          </View>
                          <Text
                            style={{
                              flex: 1,
                              color: colors.text,
                              fontSize: 15,
                              lineHeight: 20,
                              fontWeight: selected ? '800' : '600',
                            }}
                          >
                            {option}
                          </Text>
                          {selected ? <Icon name="check" size={19} color={colors.teal} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>
              ))
            ) : (
              <Card>
                <Text style={textStyles.body}>{t('stories.noQuestions')}</Text>
              </Card>
            )}

            {submitFailed ? (
              <Card accent="rgba(255,90,118,0.55)">
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <Icon name="alert" size={20} color={colors.coral} />
                  <Text style={[textStyles.body, { flex: 1 }]}>{t('stories.submitError')}</Text>
                </View>
              </Card>
            ) : null}
          </View>
        ) : null}

        {phase === 'result' && result ? (
          <View style={{ position: 'relative' }} testID="story-result">
            {result.passed ? <Confetti /> : null}
            <Card gradient={result.passed ? 'hero' : 'night'} style={{ padding: 20 }}>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <Mascot size={112} mood={result.passed ? 'cheer' : 'think'} variant="amber" float accessory="star" />
                <StarsRow stars={starsForResult(result)} size={30} />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontWeight: '900',
                    fontSize: 20,
                    lineHeight: 26,
                    textAlign: 'center',
                  }}
                >
                  {result.passed ? t('stories.resultPassed') : t('stories.resultTryAgain')}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, textAlign: 'center' }}>
                  {title}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <ResultStat
                  icon="target"
                  color={colors.teal}
                  label={t('stories.correctCount')}
                  value={
                    result.totalQuestions
                      ? `${result.correctCount}/${result.totalQuestions}${
                          correctPercent(result.correctCount, result.totalQuestions) !== null
                            ? ` · ${correctPercent(result.correctCount, result.totalQuestions)}%`
                            : ''
                        }`
                      : '—'
                  }
                />
                <ResultStat
                  icon="star"
                  color={colors.star}
                  label={t('stories.yourScore')}
                  value={formatStoryScore(result.score) || '—'}
                />
                <ResultStat
                  icon="bolt"
                  color={colors.amber}
                  label={t('stories.xpAwarded')}
                  value={`+${result.xpAwarded} ${t('home.xp')}`}
                />
                <ResultStat
                  icon="gem"
                  color={colors.gem}
                  label={t('stories.stonesAwarded')}
                  value={`+${result.spiritStoneAwarded} ${t('home.gems')}`}
                />
              </View>

              {result.bestScore !== null ? (
                <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                  <Chip
                    label={`${t('stories.bestScore')}: ${formatStoryScore(result.bestScore)}`}
                    icon="trophy"
                    color={colors.amber}
                    filled
                  />
                </View>
              ) : null}
              {result.alreadyCompleted ? (
                <Text
                  style={{
                    color: 'rgba(255,255,255,0.92)',
                    fontSize: 13.5,
                    lineHeight: 19,
                    textAlign: 'center',
                  }}
                >
                  {t('stories.alreadyCompleted')}
                </Text>
              ) : null}
            </Card>
          </View>
        ) : null}
      </ScrollView>

      {/* Thanh hành động cố định đáy màn hình */}
      <View style={styles.bottomBar}>
        {phase === 'reading' ? (
          !allRevealed ? (
            <GradientButton
              title={t('stories.continueReading')}
              icon="chevronRight"
              gradient="violet"
              onPress={revealNext}
              testID="story-continue"
            />
          ) : (
            <GradientButton
              title={story.questions.length ? t('stories.startQuiz') : t('stories.finishStory')}
              icon={story.questions.length ? 'target' : 'check'}
              gradient="amber"
              onPress={() => {
                setPhase('quiz');
                scrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
              testID="story-start-quiz"
            />
          )
        ) : phase === 'quiz' ? (
          <View style={{ gap: 7 }}>
            {!canSubmit ? (
              <Text style={[textStyles.small, { textAlign: 'center' }]}>{t('stories.answerAll')}</Text>
            ) : null}
            <GradientButton
              title={story.questions.length ? t('stories.submitAnswers') : t('stories.finishStory')}
              icon="send"
              gradient="green"
              disabled={!canSubmit}
              loading={submitMut.isPending}
              onPress={() => submitMut.mutate()}
              testID="story-submit"
            />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <GhostButton
                title={t('stories.readAgain')}
                icon="refresh"
                onPress={readAgain}
                testID="story-read-again"
              />
            </View>
            <View style={{ flex: 1 }}>
              <GradientButton
                title={t('stories.backToLibrary')}
                icon="book"
                gradient="violet"
                onPress={() => router.replace('/stories' as never)}
                testID="story-back-library"
              />
            </View>
          </View>
        )}
      </View>
    </Screen>
  );
}

function ResultStat({
  icon,
  color,
  label,
  value,
}: {
  icon: 'target' | 'star' | 'bolt' | 'gem';
  color: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.resultStat}>
      <Icon name={icon} size={20} color={color} filled />
      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }}>{value}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12 }}>{label}</Text>
    </View>
  );
}

/** Một bong bóng thoại: vai trái/phải 2 phía, kể chuyện ở giữa; chạm để nghe TTS theo vai. */
function StoryBubbleView({
  bubble,
  side,
  colorIndex,
  showTranslation,
  narratorLabel,
  listenLabel,
  onSpeak,
  testID,
}: {
  bubble: StoryBubble;
  side: 'left' | 'right' | 'center';
  colorIndex: number;
  showTranslation: boolean;
  narratorLabel: string;
  listenLabel: string;
  onSpeak: () => void;
  testID: string;
}) {
  const role = bubble.role.trim();
  const isNarrator = side === 'center' || isNarratorRole(role);
  const roleColor = colorIndex >= 0 ? ROLE_COLORS[colorIndex % ROLE_COLORS.length] : colors.muted;
  const roleGradient =
    colorIndex >= 0 ? ROLE_GRADIENTS[colorIndex % ROLE_GRADIENTS.length] : 'violet';

  if (isNarrator) {
    return (
      <Pressable
        onPress={onSpeak}
        accessibilityRole="button"
        accessibilityLabel={`${listenLabel}: ${bubble.textEn || bubble.textVi}`}
        testID={testID}
        style={({ pressed }) => [styles.narratorBubble, pressed && { opacity: 0.85 }]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Icon name="book" size={15} color={colors.amber} />
          <Text style={[textStyles.caption, { color: colors.amber }]}>
            {(role || narratorLabel).toUpperCase()}
          </Text>
          <Icon name="volume" size={15} color={colors.muted} />
        </View>
        {bubble.textEn ? (
          <Text style={[textStyles.body, { fontStyle: 'italic', textAlign: 'center' }]}>
            {bubble.textEn}
          </Text>
        ) : null}
        {showTranslation && bubble.textVi ? (
          <Text style={[textStyles.muted, { textAlign: 'center' }]}>{bubble.textVi}</Text>
        ) : null}
      </Pressable>
    );
  }

  const right = side === 'right';
  return (
    <View
      style={{
        flexDirection: right ? 'row-reverse' : 'row',
        gap: 9,
        alignItems: 'flex-end',
      }}
    >
      <Avatar name={role || '?'} size={40} gradient={roleGradient} />
      <Pressable
        onPress={onSpeak}
        accessibilityRole="button"
        accessibilityLabel={`${listenLabel}: ${role}. ${bubble.textEn || bubble.textVi}`}
        testID={testID}
        style={({ pressed }) => [
          styles.bubble,
          right ? styles.bubbleRight : styles.bubbleLeft,
          pressed && { opacity: 0.88 },
        ]}
      >
        <View
          style={{
            flexDirection: right ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 7,
          }}
        >
          <Text style={{ color: right ? '#FFFFFF' : roleColor, fontWeight: '900', fontSize: 13 }}>
            {role}
          </Text>
          <View style={[styles.speakerBtn, right && { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <Icon name="volume" size={14} color={right ? '#FFFFFF' : roleColor} />
          </View>
        </View>
        {bubble.textEn ? (
          <Text
            style={{
              color: right ? '#FFFFFF' : colors.text,
              fontSize: 16,
              lineHeight: 22,
              fontWeight: '700',
            }}
          >
            {bubble.textEn}
          </Text>
        ) : null}
        {showTranslation && bubble.textVi ? (
          <Text
            style={{
              color: right ? 'rgba(255,255,255,0.88)' : colors.muted,
              fontSize: 13.5,
              lineHeight: 19,
              borderTopWidth: 1,
              borderTopColor: right ? 'rgba(255,255,255,0.25)' : colors.borderSoft,
              paddingTop: 6,
            }}
          >
            {bubble.textVi}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  translateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
  },
  translateBtnActive: { backgroundColor: colors.violetDark, borderColor: colors.violet },
  translateBtnText: { color: colors.muted, fontWeight: '800', fontSize: 12.5 },
  bottomBar: {
    paddingTop: 4,
    paddingBottom: 14,
  },
  bubble: {
    flex: 1,
    maxWidth: '82%',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1.5,
  },
  bubbleLeft: {
    backgroundColor: colors.surface2,
    borderColor: colors.borderSoft,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
  },
  bubbleRight: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primary,
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  narratorBubble: {
    alignSelf: 'center',
    maxWidth: '92%',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,176,32,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,176,32,0.35)',
  },
  speakerBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148,163,255,0.14)',
  },
  vocabCard: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 4,
    padding: 13,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(45,212,191,0.35)',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
  },
  optionSelected: {
    backgroundColor: 'rgba(45,212,191,0.14)',
    borderColor: colors.teal,
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface3,
  },
  optionLetterSelected: { backgroundColor: colors.teal },
  optionLetterText: { color: colors.muted, fontWeight: '900', fontSize: 14 },
  resultStat: {
    flexBasis: '47%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(6,10,24,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
  },
});
