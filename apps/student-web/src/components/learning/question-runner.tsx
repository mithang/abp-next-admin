'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Gem, Heart, Star, Volume2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Progress } from '@/components/ui/primitives';
import { EmptyState } from '@/components/query-state';
import {
  asRecord,
  bool,
  idOf,
  list,
  num,
  str,
  type ApiRecord,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

/**
 * Trình làm câu hỏi dùng chung cho chương học, 5 trò chơi, exam/placement.
 * Hỗ trợ 10 loại câu trong CONTRACT theo dữ liệu backend trả về:
 * trắc nghiệm (ghép nghĩa/chọn từ/chọn nghĩa/hội thoại/đọc hiểu/ngữ pháp/
 * phản hồi tình huống/truyện tương tác), nghe hiểu (audioUrl),
 * ghép câu (chips từ), nhập text khi không có lựa chọn.
 */

export interface AnswerSelection {
  selectedOptionId?: string;
  textAnswer?: string;
  orderedWords?: string[];
}

/** Payload nộp đáp án — gửi kèm nhiều khóa để khớp DTO backend (camelCase). */
export function buildAttemptPayload({
  question,
  selection,
  chapterId,
  gameType,
  examId,
}: {
  question: ApiRecord;
  selection: AnswerSelection;
  chapterId?: string;
  gameType?: string;
  examId?: string;
}): ApiRecord {
  const answerText =
    selection.textAnswer ??
    (selection.orderedWords && selection.orderedWords.length > 0
      ? selection.orderedWords.join(' ')
      : undefined);
  return {
    questionId: idOf(question),
    chapterId,
    gameType,
    examId,
    selectedOptionId: selection.selectedOptionId,
    selectedOptionIds: selection.selectedOptionId ? [selection.selectedOptionId] : undefined,
    answer: answerText,
    answerText,
    orderedWords: selection.orderedWords,
  };
}

function questionOptions(question: ApiRecord): ApiRecord[] {
  return list(question, 'options', 'choices', 'answers', 'optionList');
}

function questionPrompt(question: ApiRecord): string {
  return (
    str(question, 'prompt', 'questionText', 'question', 'text', 'content', 'title') ?? '—'
  );
}

function isSentenceBuilder(question: ApiRecord): boolean {
  const type = (str(question, 'type', 'questionType', 'kind') ?? '').toLowerCase();
  return type.includes('sentence') || type.includes('order') || type.includes('build');
}

export interface RunnerResult {
  total: number;
  correct: number;
  lastFeedback?: ApiRecord;
}

export function QuestionRunner({
  questions,
  chapterId,
  gameType,
  examId,
  emptyMessage,
  finishLabel,
  onSubmitAnswer,
  onFinish,
}: {
  questions: ApiRecord[];
  chapterId?: string;
  gameType?: string;
  examId?: string;
  emptyMessage: string;
  finishLabel?: string;
  onSubmitAnswer: (payload: ApiRecord) => Promise<unknown>;
  onFinish?: (result: RunnerResult) => void;
}) {
  const t = useTranslations('learn');
  const tc = useTranslations('common');
  const [index, setIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | undefined>();
  const [textAnswer, setTextAnswer] = useState('');
  const [orderedWords, setOrderedWords] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<ApiRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const question = questions[index];
  const options = useMemo(() => (question ? questionOptions(question) : []), [question]);
  const sentenceMode = question ? isSentenceBuilder(question) && options.length > 0 : false;
  const audioUrl = question ? str(question, 'audioUrl', 'audio', 'listeningUrl') : undefined;
  const passage = question ? str(question, 'passage', 'readingText', 'dialogue', 'story') : undefined;
  const typeLabel = question ? str(question, 'type', 'questionType', 'kind') : undefined;

  if (questions.length === 0) return <EmptyState message={emptyMessage} />;

  if (finished) {
    const last = feedback ?? {};
    const stars = num(last, 'starsEarned', 'stars', 'sao');
    const gems = num(last, 'gemsEarned', 'gems', 'linhThach');
    return (
      <Card className="ec-pop">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-star-400/20 text-star-300">
            <Star className="size-9" fill="currentColor" aria-hidden />
          </span>
          <h2 className="text-2xl font-black">{t('resultTitle')}</h2>
          <p className="max-w-md text-ink-300">{t('resultDesc')}</p>
          <p className="text-lg font-extrabold">
            {tc('score')}: {correctCount}/{questions.length}
          </p>
          <div className="flex gap-2">
            {stars != null ? (
              <Badge variant="star">
                <Star className="size-3.5" aria-hidden /> +{stars} {tc('stars')}
              </Badge>
            ) : null}
            {gems != null ? (
              <Badge variant="gem">
                <Gem className="size-3.5" aria-hidden /> +{gems} {tc('gems')}
              </Badge>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!question) return <EmptyState message={emptyMessage} />;

  const canCheck = sentenceMode
    ? orderedWords.length > 0
    : options.length > 0
      ? Boolean(selectedOptionId)
      : textAnswer.trim() !== '';

  const resetForNext = () => {
    setSelectedOptionId(undefined);
    setTextAnswer('');
    setOrderedWords([]);
    setFeedback(null);
    setSubmitError(null);
  };

  const handleCheck = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = buildAttemptPayload({
        question,
        chapterId,
        gameType,
        examId,
        selection: { selectedOptionId, textAnswer: textAnswer.trim() || undefined, orderedWords },
      });
      const result = asRecord(await onSubmitAnswer(payload));
      setFeedback(result);
      if (bool(result, 'isCorrect', 'correct', 'isRight')) {
        setCorrectCount((count) => count + 1);
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : tc('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      onFinish?.({
        total: questions.length,
        correct: correctCount,
        lastFeedback: feedback ?? undefined,
      });
      return;
    }
    setIndex(index + 1);
    resetForNext();
  };

  const isCorrect = feedback ? bool(feedback, 'isCorrect', 'correct', 'isRight') : undefined;
  const explanation = feedback
    ? str(feedback, 'explanation', 'feedback', 'message', 'correctAnswerText')
    : undefined;
  const heartsLeft = feedback
    ? num(feedback, 'heartsRemaining', 'hearts', 'heartCount', 'tim')
    : undefined;
  const usedWords = new Set(orderedWords);

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        <Progress
          value={(index / questions.length) * 100}
          label={`${t('question')} ${index + 1}/${questions.length}`}
          className="flex-1"
        />
        <span className="text-sm font-extrabold text-ink-300">
          {index + 1}/{questions.length}
        </span>
        {heartsLeft != null ? (
          <Badge variant="heart">
            <Heart className="size-3.5" aria-hidden /> {heartsLeft}
          </Badge>
        ) : null}
      </div>

      <Card>
        <CardContent className="grid gap-5 pt-5">
          {typeLabel ? (
            <Badge variant="gem" className="justify-self-start">
              {typeLabel}
            </Badge>
          ) : null}
          <h2 className="text-xl font-extrabold leading-snug">{questionPrompt(question)}</h2>

          {passage ? (
            <p className="whitespace-pre-line rounded-2xl bg-night-800 p-4 text-ink-300">
              {passage}
            </p>
          ) : null}

          {audioUrl ? (
            <div className="flex items-center gap-3 rounded-2xl bg-night-800 p-4">
              <Volume2 className="size-6 shrink-0 text-sky-accent" aria-hidden />
              {/* eslint-disable-next-line jsx-a11y/media-has-caption -- audio bài nghe từ backend */}
              <audio controls src={audioUrl} aria-label={t('listen')} className="w-full" />
            </div>
          ) : null}

          {sentenceMode ? (
            <div className="grid gap-4">
              <p className="text-sm font-semibold text-ink-400">{t('buildSentence')}</p>
              <div
                aria-live="polite"
                className="flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-night-600 p-3"
              >
                {orderedWords.map((word, wordIndex) => (
                  <button
                    key={`${word}-${wordIndex}`}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() =>
                      setOrderedWords(orderedWords.filter((_, i) => i !== wordIndex))
                    }
                    className="rounded-xl bg-brand-500 px-3 py-1.5 font-bold text-night-950"
                  >
                    {word}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {options.map((option, optionIndex) => {
                  const word = str(option, 'text', 'label', 'word', 'content') ?? '';
                  const used = usedWords.has(word);
                  return (
                    <button
                      key={idOf(option) || optionIndex}
                      type="button"
                      disabled={used || Boolean(feedback)}
                      onClick={() => setOrderedWords([...orderedWords, word])}
                      className={cn(
                        'rounded-xl border-2 border-night-600 bg-night-800 px-3 py-1.5 font-bold transition',
                        used ? 'opacity-30' : 'hover:border-brand-400',
                      )}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : options.length > 0 ? (
            <div role="radiogroup" aria-label={t('yourAnswer')} className="grid gap-2.5">
              {options.map((option, optionIndex) => {
                const optionId = idOf(option) || String(optionIndex);
                const label =
                  str(option, 'text', 'label', 'content', 'name', 'value') ?? optionId;
                const selected = selectedOptionId === optionId;
                return (
                  <button
                    key={optionId}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={Boolean(feedback)}
                    onClick={() => setSelectedOptionId(optionId)}
                    className={cn(
                      'rounded-2xl border-2 px-4 py-3 text-left font-bold transition',
                      selected
                        ? 'border-brand-400 bg-brand-500/15 text-brand-300'
                        : 'border-night-600 bg-night-800 hover:border-night-600/60 hover:bg-night-700',
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <label htmlFor="runner-answer" className="sr-only">
                {t('yourAnswer')}
              </label>
              <Input
                id="runner-answer"
                value={textAnswer}
                disabled={Boolean(feedback)}
                onChange={(event) => setTextAnswer(event.target.value)}
                placeholder={t('typeAnswer')}
                autoComplete="off"
              />
            </div>
          )}

          {submitError ? (
            <p role="alert" className="rounded-2xl bg-heart-500/15 px-4 py-3 text-sm font-semibold text-heart-400">
              {submitError}
            </p>
          ) : null}

          {feedback ? (
            <div
              role="status"
              className={cn(
                'ec-pop flex items-start gap-3 rounded-2xl px-4 py-3',
                isCorrect ? 'bg-brand-500/15 text-brand-300' : 'bg-heart-500/15 text-heart-400',
              )}
            >
              {isCorrect ? (
                <CheckCircle2 className="mt-0.5 size-6 shrink-0" aria-hidden />
              ) : (
                <XCircle className="mt-0.5 size-6 shrink-0" aria-hidden />
              )}
              <div>
                <p className="font-extrabold">{isCorrect ? t('correct') : t('incorrect')}</p>
                {explanation ? (
                  <p className="mt-0.5 text-sm text-ink-100">
                    <span className="font-bold">{t('explanation')}: </span>
                    {explanation}
                  </p>
                ) : null}
                {heartsLeft === 0 ? <p className="mt-0.5 text-sm">{t('outOfHearts')}</p> : null}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end">
            {feedback ? (
              <Button size="lg" onClick={handleNext}>
                {index + 1 >= questions.length ? (finishLabel ?? t('finish')) : t('next')}
              </Button>
            ) : (
              <Button size="lg" disabled={!canCheck || submitting} onClick={() => void handleCheck()}>
                {t('check')}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
