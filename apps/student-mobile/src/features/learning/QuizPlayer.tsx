import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, ProgressBar } from '../../components/game-ui';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { AppEmptyState } from '../../components/ui/AppStates';
import {
  asRecord,
  idOf,
  pickBool,
  pickNum,
  pickStr,
  titleOf,
  type AnyRecord,
} from '../../lib/normalize';
import { explainAnswer } from '../ai/api';
import { playAudioUri } from '../../lib/device';

export interface QuizOption {
  id: string;
  label: string;
}

export function parseOptions(question: AnyRecord): QuizOption[] {
  const raw =
    question.options ?? question.answers ?? question.choices ?? question.optionTexts;
  if (!Array.isArray(raw)) return [];
  return raw.map((item, i) => {
    if (typeof item === 'string') return { id: item, label: item };
    const rec = asRecord(item);
    const label = pickStr(rec, ['text', 'label', 'content', 'name', 'value'], String(i + 1));
    return { id: idOf(rec) || label, label };
  });
}

export function questionText(q: AnyRecord): string {
  return pickStr(q, ['questionText', 'text', 'prompt', 'content', 'title', 'word', 'sentence']);
}

/**
 * Trình làm câu hỏi dùng chung cho chương/game/placement/sổ sai:
 * chọn đáp án hoặc nhập text, nộp từng câu qua API, hiện đúng/sai + thưởng.
 */
export function QuizPlayer({
  questions,
  onAnswer,
  onFinish,
}: {
  questions: AnyRecord[];
  onAnswer: (question: AnyRecord, answer: string) => Promise<AnyRecord>;
  onFinish?: () => void;
}) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [feedback, setFeedback] = useState<AnyRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const question = questions[index];
  const options = useMemo(() => (question ? parseOptions(question) : []), [question]);

  if (!questions.length) return <AppEmptyState message={t('quiz.noQuestions')} />;
  if (finished || !question) {
    return (
      <GameCard accent="#F59E0B">
        <Text className="text-center text-5xl">🏆</Text>
        <Heading size="lg" className="text-center">
          {t('quiz.result')}: {correctCount}/{questions.length}
        </Heading>
        <AppButton title={t('common.done')} onPress={() => onFinish?.()} />
      </GameCard>
    );
  }

  const answer = options.length ? (selected ?? '') : typed.trim();
  const audioUrl = pickStr(question, ['audioUrl', 'audio', 'soundUrl']);
  const imageHint = pickStr(question, ['imageUrl', 'hint', 'translation', 'meaning']);

  const check = async () => {
    if (!answer || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await onAnswer(question, answer);
      setFeedback(result);
      if (pickBool(result, ['isCorrect', 'correct', 'isRight'])) {
        setCorrectCount((c) => c + 1);
      }
    } catch (e) {
      setError(
        e && typeof e === 'object' && 'message' in e
          ? String((e as { message: unknown }).message)
          : t('common.failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setFeedback(null);
    setSelected(null);
    setTyped('');
    setExplanation(null);
    if (index + 1 >= questions.length) setFinished(true);
    else setIndex(index + 1);
  };

  const explain = async () => {
    try {
      const r = await explainAnswer({
        questionId: idOf(question),
        question: questionText(question),
        answer,
      });
      setExplanation(
        pickStr(r, ['explanation', 'text', 'content', 'message'], t('ai.notConfigured')),
      );
    } catch {
      setExplanation(t('ai.notConfigured'));
    }
  };

  const isCorrect = feedback
    ? pickBool(feedback, ['isCorrect', 'correct', 'isRight'])
    : false;

  return (
    <VStack space="md">
      <ProgressBar percent={((index + (feedback ? 1 : 0)) / questions.length) * 100} />
      <Text className="text-sm text-muted-foreground">
        {t('quiz.question')} {index + 1}/{questions.length}
        {pickStr(question, ['type', 'questionType'])
          ? ` • ${pickStr(question, ['type', 'questionType'])}`
          : ''}
      </Text>
      <GameCard>
        <Heading size="md">{questionText(question) || titleOf(question)}</Heading>
        {imageHint ? <Text className="text-muted-foreground">{imageHint}</Text> : null}
        {audioUrl ? (
          <AppButton
            title="🔊"
            variant="outline"
            onPress={() => void playAudioUri(audioUrl)}
          />
        ) : null}
      </GameCard>

      {options.length ? (
        <VStack space="sm">
          {options.map((opt) => (
            <GameCard
              key={opt.id + opt.label}
              accent={selected === opt.id ? '#8B5CF6' : undefined}
              onPress={feedback ? undefined : () => setSelected(opt.id)}
            >
              <Text className="text-base font-semibold">{opt.label}</Text>
            </GameCard>
          ))}
        </VStack>
      ) : (
        <AppInput
          label={t('quiz.yourAnswer')}
          value={typed}
          onChangeText={setTyped}
          placeholder={t('quiz.typeAnswer')}
        />
      )}

      {error ? <Text className="text-destructive">{error}</Text> : null}

      {feedback ? (
        <GameCard accent={isCorrect ? '#22C55E' : '#F87171'}>
          <Heading size="md">{isCorrect ? `🎉 ${t('quiz.correct')}` : `💪 ${t('quiz.wrong')}`}</Heading>
          <Text>
            ❤️ {pickNum(feedback, ['hearts', 'heartsLeft', 'remainingHearts'])} • ⭐{' '}
            {pickNum(feedback, ['stars', 'starsEarned', 'earnedStars'])} • 💎{' '}
            {pickNum(feedback, ['gems', 'gemsEarned', 'earnedGems'])}
          </Text>
          {pickStr(feedback, ['correctAnswer', 'explanation', 'feedback', 'message']) ? (
            <Text>
              {pickStr(feedback, ['correctAnswer', 'explanation', 'feedback', 'message'])}
            </Text>
          ) : null}
          {explanation ? <Text>{explanation}</Text> : null}
          <View className="gap-2">
            <AppButton title={t('quiz.explain')} variant="outline" onPress={() => void explain()} />
            <AppButton
              title={index + 1 >= questions.length ? t('quiz.finish') : t('common.continue')}
              onPress={next}
            />
          </View>
        </GameCard>
      ) : (
        <AppButton title={t('quiz.check')} onPress={() => void check()} loading={busy} disabled={!answer} />
      )}
    </VStack>
  );
}
