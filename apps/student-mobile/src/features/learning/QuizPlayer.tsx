import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { fonts } from '../../components/design/fonts';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  answerLabels,
  buildAnswerJson,
  matchColumns,
  parseOptions,
  questionKind,
  questionText,
  seededShuffle,
  storyBubbles,
  type CollectedAnswer,
  type QuestionKind,
  type QuizOption,
} from './answers';
import { explainAnswer } from '../ai/api';
import { checkAnswer, feedbackExplanation, type CheckAnswerFeedback } from './api';
import { playAudioUri, speakText } from '../../lib/device';
import {
  asArray,
  idOf,
  pickBool,
  pickNum,
  pickStr,
  type AnyRecord,
} from '../../lib/normalize';
import { colors, gradients, radius, shadow, type GradientName } from '../../components/design/theme';
import { Icon, type IconName } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import {
  Card,
  Chip,
  Confetti,
  EmptyState,
  FadeIn,
  GhostButton,
  GradientButton,
  GradientFill,
  HeartsRow,
  NightBackdrop,
  ProgressBar,
  ProgressRing,
  StarsRow,
  textStyles,
} from '../../components/design/ui';
import { haptics } from '../../components/design/haptics';

export { parseOptions, questionText };

const KIND_META: Record<QuestionKind, { icon: IconName; gradient: GradientName; instructionKey: string }> = {
  match: { icon: 'link', gradient: 'teal', instructionKey: 'quiz.instructionMatch' },
  vocab: { icon: 'book', gradient: 'primary', instructionKey: 'quiz.instructionVocab' },
  meaning: { icon: 'message', gradient: 'violet', instructionKey: 'quiz.instructionMeaning' },
  dialogue: { icon: 'users', gradient: 'pink', instructionKey: 'quiz.instructionDialogue' },
  reading: { icon: 'notebook', gradient: 'orange', instructionKey: 'quiz.instructionReading' },
  grammar: { icon: 'shield', gradient: 'coral', instructionKey: 'quiz.instructionGrammar' },
  sentence: { icon: 'puzzle', gradient: 'violet', instructionKey: 'quiz.instructionSentence' },
  listening: { icon: 'headphones', gradient: 'primary', instructionKey: 'quiz.instructionListening' },
  situation: { icon: 'sparkles', gradient: 'amber', instructionKey: 'quiz.instructionSituation' },
  story: { icon: 'book', gradient: 'pink', instructionKey: 'quiz.instructionStory' },
  choice: { icon: 'target', gradient: 'primary', instructionKey: 'quiz.instructionVocab' },
};

export interface AnswerState {
  selectedId: string | null;
  sequence: string[];
  pairs: [string, string][];
  typed: string;
}

export const emptyAnswer: AnswerState = { selectedId: null, sequence: [], pairs: [], typed: '' };

export function answerPayloadJson(kind: QuestionKind, state: AnswerState, hasOptions: boolean): string {
  if (kind === 'match' && state.pairs.length) return buildAnswerJson({ pairs: state.pairs });
  if (kind === 'sentence' && state.sequence.length) return buildAnswerJson({ sequence: state.sequence });
  if (hasOptions && state.selectedId) return buildAnswerJson({ optionIds: [state.selectedId] });
  if (state.typed.trim()) return buildAnswerJson({ text: state.typed.trim() });
  return buildAnswerJson({ optionIds: [] });
}

export function isAnswerReady(kind: QuestionKind, state: AnswerState, options: QuizOption[]): boolean {
  if (kind === 'match') {
    const cols = matchColumns(options);
    if (cols) return state.pairs.length >= Math.min(cols.left.length, cols.right.length);
  }
  if (kind === 'sentence' && options.length) return state.sequence.length >= options.length;
  if (options.length) return Boolean(state.selectedId);
  return state.typed.trim().length > 0;
}

/** Bong bóng thoại của mascot chứa đề bài (như app học thật). */
function PromptBubble({ text, mood = 'think' }: { text: string; mood?: 'think' | 'happy' }) {
  return (
    <View style={styles.promptRow}>
      <Mascot size={64} mood={mood} />
      <View style={styles.bubble}>
        <View style={styles.bubbleTail} />
        <Text style={styles.promptText}>{text}</Text>
      </View>
    </View>
  );
}

function OptionRow({
  option,
  letter,
  selected,
  disabled,
  onPress,
}: {
  option: QuizOption;
  letter: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptics.select();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      accessibilityLabel={option.label}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && !disabled && { transform: [{ scale: 0.985 }] },
      ]}
    >
      {selected ? <GradientFill name="primary" radius={radius.lg} vertical={false} /> : null}
      <View style={[styles.letterBadge, selected && styles.letterBadgeSelected]}>
        <Text style={[styles.letterText, selected && { color: '#FFFFFF' }]}>{letter}</Text>
      </View>
      <Text style={[styles.optionText, selected && { color: '#FFFFFF' }]}>{option.label}</Text>
      {selected ? <Icon name="check" size={20} color="#FFFFFF" /> : null}
    </Pressable>
  );
}

/** Nút nghe lớn: phát audioUrl nếu có, không thì TTS audioText (web). */
function ListenButton({ question, big = true }: { question: AnyRecord; big?: boolean }) {
  const { t } = useTranslation();
  const [plays, setPlays] = useState(0);
  const audioUrl = pickStr(question, ['audioUrl', 'audio', 'soundUrl']);
  const audioText = pickStr(question, ['audioText', 'ttsText']);
  const play = (rate: number) => {
    haptics.tap();
    setPlays((p) => p + 1);
    if (audioUrl) void playAudioUri(audioUrl);
    else speakText(audioText, rate);
  };
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <Pressable
        onPress={() => play(0.92)}
        accessibilityRole="button"
        accessibilityLabel={t('quiz.tapToListen')}
        style={({ pressed }) => [
          styles.listenBtn,
          !big && { width: 64, height: 64, borderRadius: 32 },
          shadow.glow(colors.primaryDark),
          pressed && { transform: [{ scale: 0.94 }] },
        ]}
      >
        <GradientFill name="primary" radius={999} />
        <Icon name="volume" size={big ? 40 : 30} color="#FFFFFF" />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          onPress={() => play(0.92)}
          accessibilityRole="button"
          accessibilityLabel={t('quiz.replay')}
          style={styles.smallPill}
        >
          <Icon name="refresh" size={15} color={colors.primary} />
          <Text style={styles.smallPillText}>
            {t('quiz.replay')}{plays ? ` · ${plays}` : ''}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => play(0.62)}
          accessibilityRole="button"
          accessibilityLabel={t('quiz.listenSlow')}
          style={styles.smallPill}
        >
          <Icon name="timer" size={15} color={colors.teal} />
          <Text style={styles.smallPillText}>{t('quiz.listenSlow')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Thân câu hỏi theo từng loại; dùng chung lesson/game/placement/sổ sai. */
export function QuestionBody({
  question,
  state,
  onChange,
  disabled,
  showTranscript,
}: {
  question: AnyRecord;
  state: AnswerState;
  onChange: (next: AnswerState) => void;
  disabled?: boolean;
  showTranscript?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const kind = questionKind(question);
  const meta = KIND_META[kind];
  const options = useMemo(() => parseOptions(question, i18n.language), [question, i18n.language]);
  const prompt = questionText(question, i18n.language);
  const passage = pickStr(question, ['passage', 'readingText']);
  const bubbles = useMemo(() => storyBubbles(question), [question]);
  const [showTranslation, setShowTranslation] = useState(false);
  const [activeLeft, setActiveLeft] = useState<string | null>(null);

  const cols = kind === 'match' ? matchColumns(options) : null;
  const shuffledRight = useMemo(
    () => (cols ? seededShuffle(cols.right, idOf(question)) : []),
    [cols, question],
  );
  const shuffledChips = useMemo(
    () => (kind === 'sentence' ? seededShuffle(options, idOf(question)) : options),
    [kind, options, question],
  );

  const pairedRight = new Set(state.pairs.map(([, r]) => r));
  const pairedLeft = new Map(state.pairs);

  const tapMatch = (side: 'left' | 'right', id: string) => {
    if (disabled) return;
    haptics.select();
    if (side === 'left') {
      if (pairedLeft.has(id)) {
        onChange({ ...state, pairs: state.pairs.filter(([l]) => l !== id) });
        setActiveLeft(null);
      } else setActiveLeft(activeLeft === id ? null : id);
      return;
    }
    if (pairedRight.has(id)) {
      onChange({ ...state, pairs: state.pairs.filter(([, r]) => r !== id) });
      return;
    }
    if (activeLeft) {
      onChange({
        ...state,
        pairs: [...state.pairs.filter(([l]) => l !== activeLeft), [activeLeft, id]],
      });
      setActiveLeft(null);
      haptics.success();
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Chip label={t(meta.instructionKey)} icon={meta.icon} color={gradients[meta.gradient][1]} filled />
        {pickNum(question, ['difficulty']) > 0 ? (
          <Chip
            label={`${t('quiz.difficulty')} ${'●'.repeat(Math.min(5, pickNum(question, ['difficulty'])))}`}
            color={colors.amber}
          />
        ) : null}
        {pickStr(question, ['skillTag', 'skill']) ? (
          <Chip label={pickStr(question, ['skillTag', 'skill'])} color={colors.violet} />
        ) : null}
      </View>

      {kind === 'listening' ? (
        <Card gradient="hero" style={{ paddingVertical: 22 }}>
          <ListenButton question={question} />
          <Text style={[styles.promptText, { textAlign: 'center', color: '#FFFFFF' }]}>{prompt}</Text>
          {showTranscript && pickStr(question, ['audioText']) ? (
            <Text style={{ color: 'rgba(255,255,255,0.85)', textAlign: 'center', fontStyle: 'italic' }}>
              {t('quiz.transcript')}: “{pickStr(question, ['audioText'])}”
            </Text>
          ) : null}
        </Card>
      ) : kind === 'story' && bubbles.length ? (
        <View style={{ gap: 10 }}>
          <PromptBubble text={prompt} mood="happy" />
          <Card>
            {bubbles.map((b, i) => {
              const mine = i % 2 === 1;
              return (
                <Pressable
                  key={i}
                  onPress={() => speakText(b.ttsText || b.textEn)}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.role}: ${b.textEn}`}
                  style={[styles.storyRow, mine && { flexDirection: 'row-reverse' }]}
                >
                  <View style={[styles.roleAvatar, mine && { backgroundColor: colors.violetDark }]}>
                    <Text style={styles.roleInitial}>{(b.role[0] ?? '?').toUpperCase()}</Text>
                  </View>
                  <View style={[styles.storyBubble, mine && styles.storyBubbleMine]}>
                    <Text style={styles.roleName}>{b.role}</Text>
                    <Text style={styles.storyText}>{b.textEn}</Text>
                    {showTranslation && b.textVi ? (
                      <Text style={styles.storyTranslation}>{b.textVi}</Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Icon name="volume" size={14} color={colors.primary} />
                      <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: '800' }}>
                        {t('quiz.tapToListen')}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
            <GhostButton
              title={t('quiz.transcript')}
              icon="eye"
              onPress={() => setShowTranslation((s) => !s)}
            />
          </Card>
        </View>
      ) : kind === 'reading' && passage ? (
        <View style={{ gap: 12 }}>
          <Card accent="rgba(255,176,32,0.45)">
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="book" size={18} color={colors.amber} />
              <Text style={textStyles.h3}>{t('quiz.passage')}</Text>
            </View>
            <Text style={[textStyles.body, { lineHeight: 24 }]}>{passage}</Text>
          </Card>
          <PromptBubble text={prompt} />
        </View>
      ) : (
        <PromptBubble text={prompt} />
      )}

      {kind === 'match' && cols ? (
        <View style={{ gap: 10 }}>
          <Text style={textStyles.muted}>{t('quiz.matchHint')}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 10 }}>
              {cols.left.map((opt) => {
                const paired = pairedLeft.has(opt.id);
                const active = activeLeft === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => tapMatch('left', opt.id)}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active || paired }}
                    accessibilityLabel={opt.label}
                    style={[
                      styles.matchTile,
                      active && styles.matchActive,
                      paired && styles.matchPaired,
                    ]}
                  >
                    <Text style={[styles.matchText, paired && { color: '#FFFFFF' }]}>{opt.label}</Text>
                    {paired ? <Icon name="link" size={16} color="#FFFFFF" /> : null}
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              {shuffledRight.map((opt) => {
                const paired = pairedRight.has(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => tapMatch('right', opt.id)}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityState={{ selected: paired }}
                    accessibilityLabel={opt.label}
                    style={[styles.matchTile, paired && styles.matchPaired]}
                  >
                    <Text style={[styles.matchText, paired && { color: '#FFFFFF' }]}>{opt.label}</Text>
                    {paired ? <Icon name="check" size={16} color="#FFFFFF" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : kind === 'sentence' && options.length ? (
        <View style={{ gap: 14 }}>
          <View>
            <Text style={textStyles.caption}>{t('quiz.yourSentence').toUpperCase()}</Text>
            <View style={styles.answerTray}>
              {state.sequence.length ? (
                state.sequence.map((id, i) => {
                  const opt = options.find((o) => o.id === id);
                  return (
                    <Pressable
                      key={`${id}-${i}`}
                      disabled={disabled}
                      onPress={() =>
                        onChange({ ...state, sequence: state.sequence.filter((_, j) => j !== i) })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={opt?.label}
                      style={styles.wordChipChosen}
                    >
                      <GradientFill name="violet" radius={12} vertical={false} />
                      <Text style={styles.wordChipText}>{opt?.label}</Text>
                    </Pressable>
                  );
                })
              ) : (
                <Text style={textStyles.muted}>{t('quiz.tapWords')}</Text>
              )}
            </View>
          </View>
          <View style={styles.wordBank}>
            {shuffledChips.map((opt) => {
              const used = state.sequence.includes(opt.id);
              return (
                <Pressable
                  key={opt.id}
                  disabled={disabled || used}
                  onPress={() => {
                    haptics.select();
                    onChange({ ...state, sequence: [...state.sequence, opt.id] });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: used }}
                  accessibilityLabel={opt.label}
                  style={[styles.wordChip, used && styles.wordChipUsed]}
                >
                  <Text style={[styles.wordChipText, used && { color: colors.faint }]}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : options.length ? (
        <View style={{ gap: 10 }} accessibilityRole="radiogroup">
          {options.map((opt, i) => (
            <OptionRow
              key={opt.id + opt.label}
              option={opt}
              letter={String.fromCharCode(65 + i)}
              selected={state.selectedId === opt.id}
              disabled={disabled}
              onPress={() => onChange({ ...state, selectedId: opt.id })}
            />
          ))}
        </View>
      ) : (
        <TextInput
          value={state.typed}
          onChangeText={(typed) => onChange({ ...state, typed })}
          placeholder={t('quiz.typeAnswer')}
          placeholderTextColor={colors.faint}
          editable={!disabled}
          accessibilityLabel={t('quiz.yourAnswer')}
          style={styles.textInput}
          multiline
        />
      )}
    </View>
  );
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface QuizPlayerProps {
  questions: AnyRecord[];
  /** Attempt thật: có thì Kiểm tra từng câu gọi check-answer lấy feedback backend.
   *  Không có (player cục bộ) giữ hành vi cũ: khóa mù, chấm khi nộp. */
  attemptId?: string;
  hearts?: number;
  unlimitedHearts?: boolean;
  /** Giây/câu cho game tốc độ; 0 = đếm giờ tăng dần. */
  secondsPerQuestion?: number;
  /** HUD game: điểm + combo chuỗi trả lời. */
  gameHud?: boolean;
  onSubmit: (answers: CollectedAnswer[]) => Promise<AnyRecord>;
  onExit: () => void;
  onFinish: () => void;
  onRetry?: () => void;
}

/**
 * Lesson/game player immersive: progress + tim + thoát, kiểm tra khóa đáp án,
 * Có attemptId thì Kiểm tra gọi check-answer: backend chấm/khóa từng câu và
 * hiện feedback đúng/sai + đáp án đúng + giải thích ngay; tim/sao/sổ sai chỉ
 * tính khi nộp toàn bộ, rồi hiện kết quả + xem lại từng câu.
 */
export function QuizPlayer({
  questions,
  attemptId,
  hearts = 5,
  unlimitedHearts,
  secondsPerQuestion = 0,
  gameHud,
  onSubmit,
  onExit,
  onFinish,
  onRetry,
}: QuizPlayerProps) {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<AnswerState>(emptyAnswer);
  const [answers, setAnswers] = useState<CollectedAnswer[]>([]);
  const [locked, setLocked] = useState<null | 'ok' | 'timeup'>(null);
  const [feedback, setFeedback] = useState<CheckAnswerFeedback | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<AnyRecord | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState(secondsPerQuestion);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const questionStartedAt = useRef(startedAt);

  const question = questions[index];
  const kind = question ? questionKind(question) : 'choice';
  const options = useMemo(
    () => (question ? parseOptions(question, i18n.language) : []),
    [question, i18n.language],
  );
  const ready = question ? isAnswerReady(kind, state, options) : false;

  const lockAnswer = useCallback(
    async (timeUp: boolean) => {
      if (!question || locked || checking) return;
      const spent = Math.max(1, Math.round((Date.now() - questionStartedAt.current) / 1000));
      const collected: CollectedAnswer = {
        questionId: idOf(question),
        userAnswerJson: timeUp
          ? buildAnswerJson({ optionIds: [] })
          : answerPayloadJson(kind, state, options.length > 0),
        timeSpentSeconds: spent,
      };
      const finishLock = (fb: CheckAnswerFeedback | null) => {
        setAnswers((prev) => [...prev, collected]);
        setFeedback(fb);
        if (timeUp || (fb && !fb.isCorrect)) {
          setCombo(0);
          haptics.error();
        } else {
          setCombo((c) => c + 1);
          setPoints((p) => p + 100 + (secondsPerQuestion ? Math.max(0, countdown) * 5 : 0));
          haptics.success();
        }
        setLocked(timeUp ? 'timeup' : 'ok');
      };
      if (!attemptId) {
        finishLock(null);
        return;
      }
      // Có attempt thật: backend chấm + khóa đáp án ngay, hiện feedback từng câu.
      setChecking(true);
      setCheckError(false);
      try {
        finishLock(await checkAnswer(attemptId, collected));
      } catch {
        if (timeUp) {
          // Hết giờ không thử lại được: vẫn khóa câu trống, submit sẽ chấm.
          finishLock(null);
        } else {
          // Lỗi check: không khóa, không suy luận đúng/sai — cho thử lại.
          setCheckError(true);
          haptics.error();
        }
      } finally {
        setChecking(false);
      }
    },
    [question, locked, checking, kind, state, options.length, secondsPerQuestion, countdown, attemptId],
  );

  useEffect(() => {
    if (result) return;
    const timer = setInterval(() => {
      setElapsed(Math.round((Date.now() - startedAt) / 1000));
      if (secondsPerQuestion && !locked && !checking) {
        setCountdown((c) => {
          if (c <= 1) {
            clearInterval(timer);
            void lockAnswer(true);
            return 0;
          }
          return c - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [result, secondsPerQuestion, locked, checking, lockAnswer, index, startedAt]);

  const submitAll = useCallback(
    async (finalAnswers: CollectedAnswer[]) => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        const r = await onSubmit(finalAnswers);
        setResult(r);
        haptics.reward();
      } catch (e) {
        setSubmitError(
          e && typeof e === 'object' && 'message' in e
            ? String((e as { message: unknown }).message)
            : t('common.failed'),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [onSubmit, t],
  );

  const next = () => {
    if (index + 1 >= questions.length) {
      void submitAll(answers);
      return;
    }
    setIndex(index + 1);
    setState(emptyAnswer);
    setLocked(null);
    setFeedback(null);
    setCheckError(false);
    setCountdown(secondsPerQuestion);
    questionStartedAt.current = Date.now();
  };

  if (!questions.length) {
    return (
      <View style={styles.root}>
        <NightBackdrop />
        <SafeAreaView style={styles.safe}>
          <EmptyState message={t('quiz.noQuestions')} mood="think" actionLabel={t('common.back')} onAction={onExit} />
        </SafeAreaView>
      </View>
    );
  }

  if (result) {
    return (
      <ResultView
        result={result}
        questions={questions}
        answers={answers}
        elapsed={elapsed}
        onFinish={onFinish}
        onRetry={onRetry}
      />
    );
  }

  const progress = ((index + (locked ? 1 : 0)) / questions.length) * 100;

  return (
    <View style={styles.root}>
      <NightBackdrop />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        {/* Thanh trên: thoát + progress + tim */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => setConfirmExit(true)}
            accessibilityRole="button"
            accessibilityLabel={t('common.exit')}
            hitSlop={8}
            style={({ pressed }) => [styles.exitBtn, pressed && { opacity: 0.7 }]}
          >
            <Icon name="x" size={22} color={colors.muted} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <ProgressBar percent={progress} height={14} gradient="green" />
          </View>
          <View style={styles.heartsChip}>
            <Icon name="heart" size={19} color={colors.heart} filled />
            <Text style={styles.heartsText}>{unlimitedHearts ? '∞' : hearts}</Text>
          </View>
        </View>

        <View style={styles.hudRow}>
          <Chip
            label={t('quiz.questionOf', { current: index + 1, total: questions.length })}
            icon="flag"
            color={colors.primary}
          />
          <Chip
            label={secondsPerQuestion ? `${countdown}s` : formatClock(elapsed)}
            icon="timer"
            color={secondsPerQuestion && countdown <= 5 ? colors.coral : colors.amber}
            filled={Boolean(secondsPerQuestion && countdown <= 5)}
          />
          {gameHud ? (
            <>
              <Chip label={`${points}`} icon="bolt" color={colors.amber} />
              <Chip label={`x${combo}`} icon="flame" color={colors.flame} />
            </>
          ) : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeIn key={index}>
            <QuestionBody
              question={question}
              state={state}
              onChange={setState}
              disabled={Boolean(locked) || checking}
              showTranscript={Boolean(locked)}
            />
          </FadeIn>
          {checkError && !locked ? (
            <Card accent="rgba(255,90,118,0.55)">
              <View style={{ gap: 8 }}>
                <Text style={{ color: colors.coral, fontWeight: '800', fontSize: 15 }}>
                  {t('quiz.checkFailed')}
                </Text>
                <Text style={textStyles.muted}>{t('quiz.checkFailedBody')}</Text>
                <GradientButton
                  title={t('common.retry')}
                  icon="refresh"
                  loading={checking}
                  onPress={() => void lockAnswer(false)}
                  testID="quiz-check-retry"
                />
              </View>
            </Card>
          ) : null}
          {submitError ? (
            <Card accent="rgba(255,90,118,0.55)">
              <Text style={{ color: colors.coral, fontWeight: '700' }}>{submitError}</Text>
              <GradientButton
                title={t('common.retry')}
                icon="refresh"
                loading={submitting}
                onPress={() => void submitAll(answers)}
              />
            </Card>
          ) : null}
        </ScrollView>

        {/* Panel dưới: Kiểm tra / feedback khóa đáp án */}
        {locked ? (
          <FadeIn>
            {feedback ? (
              <View
                style={[
                  styles.feedbackPanelCol,
                  feedback.isCorrect && locked !== 'timeup' ? styles.feedbackOk : styles.feedbackBad,
                ]}
                testID="quiz-feedback"
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Mascot
                    size={58}
                    mood={feedback.isCorrect && locked !== 'timeup' ? 'cheer' : 'sad'}
                    variant={feedback.isCorrect && locked !== 'timeup' ? 'teal' : 'pink'}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.feedbackTitle}>
                      {locked === 'timeup'
                        ? t('quiz.timeUp')
                        : feedback.isCorrect
                          ? t('quiz.correct')
                          : t('quiz.wrong')}
                    </Text>
                    <Text style={styles.feedbackBody}>
                      {feedback.alreadyChecked
                        ? t('quiz.alreadyChecked')
                        : feedback.totalQuestions > 0
                          ? t('quiz.checkedProgress', {
                              checked: feedback.checkedCount,
                              total: feedback.totalQuestions,
                              correct: feedback.correctCount,
                            })
                          : t('quiz.lockedTitle')}
                    </Text>
                  </View>
                </View>
                {answerLabels(question, feedback.correctAnswerJson, i18n.language) ? (
                  <Text style={styles.feedbackBody}>
                    {t('quiz.correctAnswer')}:{' '}
                    <Text style={{ color: colors.green, fontWeight: '900', fontSize: 14.5 }}>
                      {answerLabels(question, feedback.correctAnswerJson, i18n.language)}
                    </Text>
                  </Text>
                ) : null}
                {feedbackExplanation(feedback, i18n.language) ? (
                  <View style={styles.explainBox}>
                    <Text style={[textStyles.caption, { color: colors.amber }]}>
                      {t('quiz.explanation').toUpperCase()}
                    </Text>
                    <Text style={textStyles.body}>{feedbackExplanation(feedback, i18n.language)}</Text>
                  </View>
                ) : null}
                <GradientButton
                  title={index + 1 >= questions.length ? t('quiz.submitAll') : t('common.continue')}
                  gradient={feedback.isCorrect && locked !== 'timeup' ? 'green' : 'coral'}
                  loading={submitting}
                  onPress={next}
                  style={{ alignSelf: 'stretch' }}
                  testID="quiz-next"
                />
              </View>
            ) : (
              <View
                style={[
                  styles.feedbackPanel,
                  locked === 'timeup' ? styles.feedbackBad : styles.feedbackOk,
                ]}
              >
                <Mascot size={58} mood={locked === 'timeup' ? 'sad' : 'cheer'} variant={locked === 'timeup' ? 'pink' : 'teal'} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.feedbackTitle}>
                    {locked === 'timeup' ? t('quiz.timeUp') : t('quiz.lockedTitle')}
                  </Text>
                  <Text style={styles.feedbackBody}>{t('quiz.lockedBody')}</Text>
                </View>
                <GradientButton
                  title={index + 1 >= questions.length ? t('quiz.submitAll') : t('common.continue')}
                  gradient={locked === 'timeup' ? 'coral' : 'green'}
                  loading={submitting}
                  onPress={next}
                  style={{ minWidth: 128 }}
                  testID="quiz-next"
                />
              </View>
            )}
          </FadeIn>
        ) : (
          <GradientButton
            title={checking ? t('quiz.checking') : t('quiz.check')}
            icon="check"
            disabled={!ready}
            loading={checking}
            onPress={() => void lockAnswer(false)}
            testID="quiz-check"
          />
        )}
      </SafeAreaView>

      <Modal visible={confirmExit} transparent animationType="fade" onRequestClose={() => setConfirmExit(false)}>
        <View style={styles.modalBackdrop}>
          <Card style={{ width: '100%', maxWidth: 360, alignItems: 'center', paddingVertical: 24 }}>
            <View style={{ alignItems: 'center', gap: 10, width: '100%' }}>
              <Mascot size={84} mood="sad" variant="violet" />
              <Text style={textStyles.h2}>{t('common.exitConfirmTitle')}</Text>
              <Text style={[textStyles.muted, { textAlign: 'center' }]}>{t('common.exitConfirmBody')}</Text>
              <GradientButton title={t('common.stay')} onPress={() => setConfirmExit(false)} style={{ alignSelf: 'stretch' }} />
              <GhostButton title={t('common.exit')} danger onPress={onExit} style={{ alignSelf: 'stretch' }} />
            </View>
          </Card>
        </View>
      </Modal>
    </View>
  );
}

/** Kết quả: sao/XP cấp/linh thạch/tim mất/accuracy + xem lại từng câu. */
export function ResultView({
  result,
  questions,
  answers,
  elapsed,
  onFinish,
  onRetry,
}: {
  result: AnyRecord;
  questions: AnyRecord[];
  answers: CollectedAnswer[];
  elapsed: number;
  onFinish: () => void;
  onRetry?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [aiText, setAiText] = useState<Record<number, string>>({});
  const total = pickNum(result, ['totalQuestions'], questions.length);
  const correct = pickNum(result, ['correctCount']);
  const score = pickNum(result, ['scorePercent'], total ? Math.round((correct / total) * 100) : 0);
  const stars = pickNum(result, ['starsEarned']);
  const stones = pickNum(result, ['spiritStonesEarned', 'gemsEarned']);
  const heartsLost = pickNum(result, ['heartsLost']);
  const heartsLeft = pickNum(result, ['heartsRemaining', 'heartsLeft']);
  const level = pickNum(result, ['level']);
  const unlimited = pickBool(result, ['unlimitedHearts']);
  const results = asArray(result, 'results');
  const achievements = Array.isArray(result.unlockedAchievementCodes)
    ? (result.unlockedAchievementCodes as string[])
    : [];
  const mood = score >= 80 ? 'cheer' : score >= 50 ? 'happy' : 'sad';
  const headline = score >= 80 ? t('quiz.resultGreat') : score >= 50 ? t('quiz.resultGood') : t('quiz.resultTry');

  const explain = async (i: number) => {
    const q = questions[i];
    const r = results[i] ?? {};
    try {
      const res = await explainAnswer({
        question: questionText(q, i18n.language),
        correctAnswer: answerLabels(q, pickStr(r, ['correctAnswerJson']), i18n.language),
        studentAnswer: answerLabels(q, answers[i]?.userAnswerJson, i18n.language),
      });
      setAiText((prev) => ({
        ...prev,
        [i]: pickStr(res, ['result', 'explanation', 'text', 'content', 'message'], t('ai.notConfigured')),
      }));
    } catch {
      setAiText((prev) => ({ ...prev, [i]: t('ai.notConfigured') }));
    }
  };

  return (
    <View style={styles.root}>
      <NightBackdrop />
      {score >= 50 ? <Confetti /> : null}
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
          <FadeIn>
            <Card gradient="hero" style={{ alignItems: 'center', paddingVertical: 24 }}>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <Mascot size={116} mood={mood} accessory={score >= 80 ? 'crown' : 'star'} float />
                <Text style={[textStyles.h1, { textAlign: 'center' }]}>{t('quiz.resultTitle')}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.88)', textAlign: 'center' }}>{headline}</Text>
                <StarsRow stars={stars} size={40} />
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                  {correct}/{total} · {score}%
                </Text>
              </View>
            </Card>
          </FadeIn>

          <FadeIn delay={90}>
            <View style={styles.resultGrid}>
              <Card style={styles.resultCell}>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <ProgressRing percent={score} size={76} stroke={9} color={colors.green}>
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17 }}>{score}%</Text>
                  </ProgressRing>
                  <Text style={textStyles.small}>{t('common.accuracy')}</Text>
                </View>
              </Card>
              <Card style={styles.resultCell}>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <Icon name="gem" size={34} color={colors.gem} filled />
                  <Text style={styles.resultValue}>+{stones}</Text>
                  <Text style={textStyles.small}>{t('quiz.stonesEarned')}</Text>
                </View>
              </Card>
              <Card style={styles.resultCell}>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <Icon name="timer" size={34} color={colors.amber} />
                  <Text style={styles.resultValue}>{formatClock(elapsed)}</Text>
                  <Text style={textStyles.small}>{t('common.time')}</Text>
                </View>
              </Card>
              <Card style={styles.resultCell}>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <HeartsRow hearts={heartsLeft} unlimited={unlimited} size={19} />
                  <Text style={styles.resultValue}>
                    {unlimited ? '∞' : `${heartsLeft}`}
                    {heartsLost ? `  (-${heartsLost})` : ''}
                  </Text>
                  <Text style={textStyles.small}>
                    {heartsLost ? t('quiz.heartsLost') : t('quiz.heartsLeft')}
                  </Text>
                </View>
              </Card>
            </View>
          </FadeIn>

          {level > 0 || achievements.length ? (
            <FadeIn delay={150}>
              <Card>
                {level > 0 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Icon name="medal" size={26} color={colors.amber} />
                    <Text style={textStyles.h3}>
                      {t('quiz.levelUp')}: {level}/12
                    </Text>
                  </View>
                ) : null}
                {achievements.map((code) => (
                  <View key={code} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Icon name="trophy" size={24} color={colors.star} filled />
                    <Text style={textStyles.body}>
                      {t('quiz.achievementUnlocked')}: {code}
                    </Text>
                  </View>
                ))}
              </Card>
            </FadeIn>
          ) : null}

          <Text style={textStyles.h2}>{t('quiz.reviewAnswers')}</Text>
          {questions.map((q, i) => {
            const r = results[i] ?? {};
            const isCorrect = pickBool(r, ['isCorrect', 'correct']);
            const explanation =
              i18n.language.startsWith('en')
                ? pickStr(r, ['explanationEn', 'explanationVi', 'explanation'])
                : pickStr(r, ['explanationVi', 'explanationEn', 'explanation']);
            const open = openIndex === i;
            return (
              <Card
                key={idOf(q) || i}
                accent={isCorrect ? 'rgba(46,213,115,0.55)' : 'rgba(255,90,118,0.55)'}
                onPress={() => setOpenIndex(open ? null : i)}
                accessibilityLabel={questionText(q, i18n.language)}
              >
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <View
                    style={[
                      styles.resultBadge,
                      { backgroundColor: isCorrect ? colors.greenDark : colors.coralDark },
                    ]}
                  >
                    <Icon name={isCorrect ? 'check' : 'x'} size={18} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[textStyles.h3, { fontSize: 15 }]}>
                      {i + 1}. {questionText(q, i18n.language)}
                    </Text>
                    <Text style={{ color: isCorrect ? colors.green : colors.coral, fontWeight: '800', fontSize: 13.5 }}>
                      {isCorrect ? t('quiz.correct') : t('quiz.wrong')}
                    </Text>
                  </View>
                  <Icon name={open ? 'chevronLeft' : 'chevronRight'} size={20} color={colors.faint} />
                </View>
                {open ? (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <Mascot size={46} mood={isCorrect ? 'cheer' : 'think'} variant={isCorrect ? 'teal' : 'violet'} />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={textStyles.muted}>
                          {t('quiz.yourChoice')}:{' '}
                          <Text style={{ color: colors.text, fontWeight: '800' }}>
                            {answerLabels(q, answers[i]?.userAnswerJson, i18n.language) || '—'}
                          </Text>
                        </Text>
                        <Text style={textStyles.muted}>
                          {t('quiz.correctAnswer')}:{' '}
                          <Text style={{ color: colors.green, fontWeight: '800' }}>
                            {answerLabels(q, pickStr(r, ['correctAnswerJson']), i18n.language) || '—'}
                          </Text>
                        </Text>
                      </View>
                    </View>
                    {explanation ? (
                      <View style={styles.explainBox}>
                        <Text style={[textStyles.caption, { color: colors.amber }]}>
                          {t('quiz.explanation').toUpperCase()}
                        </Text>
                        <Text style={textStyles.body}>{explanation}</Text>
                      </View>
                    ) : null}
                    {aiText[i] ? (
                      <View style={styles.explainBox}>
                        <Text style={textStyles.body}>{aiText[i]}</Text>
                      </View>
                    ) : (
                      <GhostButton title={t('quiz.explain')} icon="sparkles" onPress={() => void explain(i)} />
                    )}
                  </View>
                ) : null}
              </Card>
            );
          })}

          {onRetry ? (
            <GhostButton title={t('common.playAgain')} icon="refresh" onPress={onRetry} />
          ) : null}
          <GradientButton title={t('common.done')} icon="check" gradient="green" onPress={onFinish} testID="quiz-done" />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exitBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  heartsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  heartsText: { color: colors.text, fontWeight: '900', fontSize: 15 },
  hudRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  promptRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bubble: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: 16,
    ...shadow.card,
  },
  bubbleTail: {
    position: 'absolute',
    left: -7,
    top: 26,
    width: 14,
    height: 14,
    backgroundColor: colors.surface2,
    borderLeftWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: colors.border,
    transform: [{ rotate: '45deg' }],
  },
  promptText: { color: colors.text, fontSize: 18, lineHeight: 25, fontWeight: '800' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    borderBottomWidth: 4,
    borderBottomColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    overflow: 'hidden',
  },
  optionSelected: { borderColor: colors.primary, borderBottomColor: colors.primaryDeep },
  letterBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  letterBadgeSelected: { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: 'rgba(255,255,255,0.5)' },
  letterText: { color: colors.muted, fontWeight: '900', fontSize: 14 },
  optionText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  listenBtn: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  smallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 42,
    backgroundColor: 'rgba(6,10,24,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
  },
  smallPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  storyRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  roleAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleInitial: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  storyBubble: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    padding: 12,
  },
  storyBubbleMine: {
    backgroundColor: '#2A1B54',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 6,
  },
  roleName: { color: colors.amber, fontSize: 11.5, fontWeight: '900', letterSpacing: 0.5 },
  storyText: { color: colors.text, fontSize: 15.5, lineHeight: 22, fontWeight: '600' },
  storyTranslation: { color: colors.muted, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  matchTile: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    borderBottomWidth: 4,
    borderBottomColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  matchActive: { borderColor: colors.primary, backgroundColor: colors.surface3 },
  matchPaired: { backgroundColor: colors.greenDark, borderColor: colors.green, borderBottomColor: '#14532D' },
  matchText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '800' },
  answerTray: {
    minHeight: 64,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
  wordBank: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, justifyContent: 'center' },
  wordChip: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderBottomWidth: 4,
    borderBottomColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  wordChipChosen: {
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  wordChipUsed: { backgroundColor: 'rgba(18,27,56,0.5)', borderColor: colors.borderSoft },
  wordChipText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  textInput: {
    minHeight: 64,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    color: colors.text,
    fontSize: 16,
    fontFamily: fonts.bodyMedium,
    padding: 14,
    textAlignVertical: 'top',
  },
  feedbackPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 6,
  },
  feedbackPanelCol: {
    gap: 10,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 6,
  },
  feedbackOk: { backgroundColor: 'rgba(20,83,45,0.55)', borderColor: 'rgba(46,213,115,0.6)' },
  feedbackBad: { backgroundColor: 'rgba(80,18,36,0.6)', borderColor: 'rgba(255,90,118,0.6)' },
  feedbackTitle: { color: colors.text, fontSize: 16.5, fontWeight: '900' },
  feedbackBody: { color: colors.muted, fontSize: 12.5, lineHeight: 17 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3,6,16,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  resultCell: { flexGrow: 1, flexBasis: '45%', paddingVertical: 16 },
  resultValue: { color: colors.text, fontSize: 19, fontWeight: '900' },
  resultBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  explainBox: {
    backgroundColor: 'rgba(255,176,32,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,176,32,0.35)',
    borderRadius: radius.md,
    padding: 12,
    gap: 5,
  },
});
