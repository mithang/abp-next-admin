'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Flame,
  Gem,
  Heart,
  Languages,
  Link2,
  Loader2,
  MessageCircle,
  Puzzle,
  RotateCcw,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Turtle,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input } from '@/components/ui/primitives';
import { EmptyState } from '@/components/query-state';
import { Mascot, MascotBubble } from '@/components/gamification/mascot';
import { StarsRow } from '@/components/gamification/widgets';
import {
  asRecord,
  bool,
  idOf,
  list,
  localStr,
  num,
  str,
  type ApiRecord,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';
import {
  buildUserAnswerJson,
  checkExplanation,
  correctAnswerDisplayFromJson,
  optionLabel,
  parseCheckAnswerFeedback,
  questionKind,
  questionOptions,
  questionPrompt,
  selectionComplete,
  selectionDisplay,
  type AnswerSelection,
  type CheckAnswerFeedback,
  type QuestionKind,
  type RunnerAnswer,
  type RunnerResult,
} from '@/lib/learning/question';

export {
  buildAttemptPayload,
  buildUserAnswerJson,
  optionLabel,
  questionKind,
  questionOptions,
  questionPrompt,
  selectionComplete,
  selectionDisplay,
  type AnswerSelection,
  type QuestionKind,
  type RunnerAnswer,
  type RunnerResult,
} from '@/lib/learning/question';

/**
 * Lesson/Game player immersive dùng chung cho chương học, 5 trò chơi,
 * sổ câu sai và exam. Đúng contract backend thật:
 * - Start trả { attemptId, questions: PlayQuestionDto[], hearts }.
 * - Câu hỏi: type enum 1–10, promptVi/En, options[{id,textVi,textEn}],
 *   passage, audioText/audioUrl, storyScript[{role,textEn,textVi}].
 * - Kiểm tra từng câu (khi có attemptId thật): POST
 *   learning/attempts/{attemptId}/check-answer { questionId, userAnswerJson,
 *   timeSpentSeconds } → feedback đúng/sai + đáp án đúng + giải thích từ
 *   server, đáp án bị khóa; lỗi check thì không khóa, cho thử lại hoặc đi
 *   tiếp không kiểm tra (server chấm ở submit). Không có attemptId → flow cũ.
 * - Nộp một lần POST learning/attempts { attemptId, answers: [
 *   { questionId, userAnswerJson, timeSpentSeconds } ] } với userAnswerJson
 *   dạng {"optionIds":[...]} | {"pairs":[[l,r]]} | {"sequence":[ids]} | {"text":"..."}.
 * - Kết quả SubmitAttemptResultDto: correctCount, scorePercent, starsEarned,
 *   spiritStonesEarned, heartsLost/Remaining, results[{isCorrect,
 *   correctAnswerJson, explanationVi/En}] → màn kết quả + review từng câu.
 */

/** Đọc đáp án đúng từ correctAnswerJson để hiển thị ở review (helper dùng chung với feedback từng câu). */
function correctAnswerDisplay(
  question: ApiRecord,
  result: ApiRecord,
  locale: string,
): string | undefined {
  const raw = str(result, 'correctAnswerJson', 'correctAnswer');
  if (!raw) return str(result, 'correctAnswerText');
  return correctAnswerDisplayFromJson(question, raw, locale);
}

/** Phát TTS tiếng Anh (audioText của backend) — thường/chậm. */
function speak(text: string, rate: number, onEnd?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = rate;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

const KIND_META: Record<QuestionKind, { labelKey: string; icon: typeof BookOpen; badge: string }> = {
  match: { labelKey: 'matchTitle', icon: Link2, badge: 'border-gem-400/40 bg-gem-500/15 text-gem-300' },
  vocab: { labelKey: 'vocabTitle', icon: Languages, badge: 'border-brand-400/40 bg-brand-500/15 text-brand-300' },
  meaning: { labelKey: 'meaningTitle', icon: Languages, badge: 'border-brand-400/40 bg-brand-500/15 text-brand-300' },
  dialogue: { labelKey: 'dialogueTitle', icon: MessageCircle, badge: 'border-mint-400/40 bg-mint-500/15 text-mint-300' },
  reading: { labelKey: 'readingTitle', icon: BookOpen, badge: 'border-star-400/40 bg-star-400/15 text-star-300' },
  grammar: { labelKey: 'grammarTitle', icon: Puzzle, badge: 'border-heart-400/40 bg-heart-500/15 text-heart-400' },
  sentence: { labelKey: 'sentenceTitle', icon: Puzzle, badge: 'border-mint-400/40 bg-mint-500/15 text-mint-300' },
  listening: { labelKey: 'listenTitle', icon: Volume2, badge: 'border-brand-400/40 bg-brand-500/15 text-brand-300' },
  situation: { labelKey: 'situationTitle', icon: MessageCircle, badge: 'border-coral-400/40 bg-coral-500/15 text-coral-300' },
  story: { labelKey: 'storyTitle', icon: Sparkles, badge: 'border-gem-400/40 bg-gem-500/15 text-gem-300' },
  choice: { labelKey: 'question', icon: BookOpen, badge: 'border-night-600 bg-night-800 text-ink-300' },
};

const PAIR_COLORS = [
  'border-brand-400 bg-brand-500/20 text-brand-300',
  'border-mint-400 bg-mint-500/20 text-mint-300',
  'border-star-400 bg-star-400/20 text-star-300',
  'border-gem-400 bg-gem-500/20 text-gem-300',
  'border-coral-400 bg-coral-500/20 text-coral-300',
  'border-heart-400 bg-heart-500/20 text-heart-400',
];

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Một câu hỏi với UI riêng theo loại — dùng cả cho placement từng câu. */
export function QuestionCard({
  question,
  selection,
  onChange,
  locked,
}: {
  question: ApiRecord;
  selection: AnswerSelection;
  onChange: (selection: AnswerSelection) => void;
  locked?: boolean;
}) {
  const t = useTranslations('learn');
  const locale = useLocale();
  const kind = questionKind(question);
  const options = useMemo(() => questionOptions(question), [question]);
  const passage = str(question, 'passage', 'readingText', 'dialogue');
  const audioUrl = str(question, 'audioUrl', 'audio', 'listeningUrl');
  const audioText = str(question, 'audioText', 'ttsText');
  const story = list(question, 'storyScript', 'story', 'bubbles');
  const [speaking, setSpeaking] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [pendingLeft, setPendingLeft] = useState<string | undefined>();

  useEffect(() => {
    setPendingLeft(undefined);
    setSpeaking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [question]);

  const playAudio = (rate: number) => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.playbackRate = rate;
      setSpeaking(true);
      audio.onended = () => setSpeaking(false);
      void audio.play().catch(() => setSpeaking(false));
      return;
    }
    if (audioText) {
      setSpeaking(true);
      speak(audioText, rate, () => setSpeaking(false));
    }
  };

  const meta = KIND_META[kind];
  const prompt = questionPrompt(question, locale);

  // Ghép cặp: trái = textEn (id l*), phải = textVi (id r*) theo seed backend.
  const leftOptions = options.filter(
    (option) => idOf(option).startsWith('l') || (str(option, 'textEn') && !str(option, 'textVi')),
  );
  const rightOptions = options.filter((option) => !leftOptions.includes(option));
  const shuffledRight = useMemo(() => {
    const arr = [...rightOptions];
    if (arr.length > 1) arr.push(arr.shift() as ApiRecord);
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);
  const pairs = selection.pairs ?? [];
  const pairIndexOf = (id: string) => pairs.findIndex(([l, r]) => l === id || r === id);

  const handlePairTap = (option: ApiRecord, side: 'left' | 'right') => {
    if (locked) return;
    const id = idOf(option);
    const existing = pairIndexOf(id);
    if (existing >= 0) {
      onChange({ ...selection, pairs: pairs.filter((_, i) => i !== existing) });
      setPendingLeft(undefined);
      return;
    }
    if (side === 'left') {
      setPendingLeft(pendingLeft === id ? undefined : id);
      return;
    }
    if (pendingLeft) {
      onChange({ ...selection, pairs: [...pairs, [pendingLeft, id]] });
      setPendingLeft(undefined);
    }
  };

  const sequenceIds = selection.sequenceIds ?? [];
  const optionById = (id: string) => options.find((option) => idOf(option) === id);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wide',
            meta.badge,
          )}
        >
          <meta.icon className="size-3.5" aria-hidden /> {t(meta.labelKey)}
        </span>
        {str(question, 'skillTag', 'skill') ? (
          <Badge variant="outline">{str(question, 'skillTag', 'skill')}</Badge>
        ) : null}
      </div>

      <MascotBubble mood="think" mascotClassName="size-16 sm:size-20">
        <h2 className="text-lg font-extrabold leading-snug sm:text-xl">{prompt}</h2>
      </MascotBubble>

      {kind === 'story' && story.length > 0 ? (
        <div className="grid gap-3 rounded-[var(--radius-card)] border border-gem-400/30 bg-gradient-to-b from-gem-500/10 to-night-900 p-4 sm:p-5">
          {story.map((bubble, index) => {
            const role = str(bubble, 'role', 'speaker') ?? '—';
            const textEn = str(bubble, 'textEn', 'text') ?? '';
            const textVi = str(bubble, 'textVi', 'translation');
            const mine = index % 2 === 1;
            return (
              <div key={index} className={cn('flex items-end gap-2.5', mine && 'flex-row-reverse')}>
                <span
                  aria-hidden
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-full text-sm font-black text-white',
                    mine
                      ? 'bg-gradient-to-br from-gem-400 to-purple-700'
                      : 'bg-gradient-to-br from-brand-400 to-blue-700',
                  )}
                >
                  {role.charAt(0).toUpperCase()}
                </span>
                <div
                  className={cn(
                    'max-w-[80%] rounded-3xl px-4 py-2.5 shadow-[var(--shadow-pop)]',
                    mine
                      ? 'rounded-br-md bg-gem-500/25'
                      : 'rounded-bl-md border border-night-600 bg-night-800',
                  )}
                >
                  <p className="text-[0.65rem] font-black uppercase tracking-wider text-ink-400">
                    {role}
                  </p>
                  <p className="font-bold leading-relaxed">{textEn}</p>
                  {showTranslation && textVi ? (
                    <p className="mt-0.5 text-sm text-ink-300">{textVi}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label={`${t('speakBubble')}: ${textEn}`}
                  onClick={() => speak(str(bubble, 'ttsText') ?? textEn, 0.95)}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-night-600 bg-night-800 text-brand-300 transition hover:border-brand-400 hover:text-brand-400"
                >
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            aria-pressed={showTranslation}
            onClick={() => setShowTranslation(!showTranslation)}
            className="justify-self-start text-sm font-extrabold text-brand-300 hover:text-brand-400"
          >
            {showTranslation ? t('hideTranslation') : t('showTranslation')}
          </button>
        </div>
      ) : null}

      {passage && kind !== 'story' ? (
        kind === 'dialogue' || kind === 'situation' ? (
          <div className="grid gap-2.5 rounded-[var(--radius-card)] border border-mint-400/25 bg-mint-500/5 p-4 sm:p-5">
            {passage
              .split(/\n+/)
              .filter(Boolean)
              .map((line, index) => (
                <p
                  key={index}
                  className={cn(
                    'max-w-[85%] rounded-3xl px-4 py-2.5 font-semibold leading-relaxed',
                    index % 2 === 1
                      ? 'justify-self-end rounded-br-md bg-brand-500/25'
                      : 'justify-self-start rounded-bl-md border border-night-600 bg-night-800',
                  )}
                >
                  {line}
                </p>
              ))}
          </div>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-star-400/25 bg-gradient-to-b from-star-400/10 to-night-900 p-5">
            <p className="whitespace-pre-line text-[1.05rem] font-medium leading-relaxed text-ink-100">
              {passage}
            </p>
          </div>
        )
      ) : null}

      {(kind === 'listening' || audioUrl || audioText) && (audioUrl || audioText) ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-brand-400/30 bg-gradient-to-r from-brand-500/15 to-mint-500/10 p-4 sm:p-5">
          <button
            type="button"
            onClick={() => playAudio(1)}
            aria-label={t('playNormal')}
            className="ec-pulse-ring grid size-16 shrink-0 place-items-center rounded-full bg-[linear-gradient(180deg,#38bdf8,#0284c7)] text-white shadow-[0_6px_0_#075985] transition active:translate-y-1 active:shadow-none"
          >
            <Volume2 className="size-8" aria-hidden />
          </button>
          <div className="grid gap-2">
            <div className="flex h-8 items-center gap-1" aria-hidden>
              {[0.5, 0.9, 0.65, 1, 0.75, 0.95, 0.55, 0.85, 0.6, 1, 0.7, 0.9].map((h, i) => (
                <span
                  key={i}
                  className={cn(
                    'w-1.5 origin-center rounded-full bg-brand-300',
                    speaking && 'animate-[ec-wave_0.7s_ease-in-out_infinite]',
                  )}
                  style={{ height: `${h * 100}%`, animationDelay: `${i * 70}ms` }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => playAudio(1)}>
                <Volume2 aria-hidden /> {t('playNormal')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => playAudio(0.65)}>
                <Turtle aria-hidden /> {t('playSlow')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {kind === 'match' && leftOptions.length > 0 ? (
        <div className="grid gap-3">
          <p className="flex items-center justify-between text-sm font-bold text-ink-400">
            <span>{t('tapToPair')}</span>
            <span aria-live="polite">
              {t('pairDone', { count: pairs.length, total: leftOptions.length })}
            </span>
          </p>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="grid content-start gap-2.5">
              {leftOptions.map((option) => {
                const id = idOf(option);
                const pairIndex = pairIndexOf(id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={locked}
                    aria-pressed={pendingLeft === id || pairIndex >= 0}
                    onClick={() => handlePairTap(option, 'left')}
                    className={cn(
                      'rounded-2xl border-2 px-4 py-3.5 text-left font-extrabold transition active:scale-[0.98]',
                      pairIndex >= 0
                        ? PAIR_COLORS[pairIndex % PAIR_COLORS.length]
                        : pendingLeft === id
                          ? 'border-brand-400 bg-brand-500/25 text-brand-300 shadow-[var(--shadow-glow)]'
                          : 'border-night-600 bg-night-800 hover:border-brand-400/70',
                    )}
                  >
                    {str(option, 'textEn') ?? optionLabel(option, locale)}
                    {pairIndex >= 0 ? (
                      <span className="ml-2 inline-grid size-5 place-items-center rounded-full bg-night-950/60 text-[0.65rem]">
                        {pairIndex + 1}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="grid content-start gap-2.5">
              {shuffledRight.map((option) => {
                const id = idOf(option);
                const pairIndex = pairIndexOf(id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={locked}
                    aria-pressed={pairIndex >= 0}
                    onClick={() => handlePairTap(option, 'right')}
                    className={cn(
                      'rounded-2xl border-2 px-4 py-3.5 text-left font-extrabold transition active:scale-[0.98]',
                      pairIndex >= 0
                        ? PAIR_COLORS[pairIndex % PAIR_COLORS.length]
                        : 'border-night-600 bg-night-800 hover:border-mint-400/70',
                    )}
                  >
                    {str(option, 'textVi') ?? optionLabel(option, locale)}
                    {pairIndex >= 0 ? (
                      <span className="ml-2 inline-grid size-5 place-items-center rounded-full bg-night-950/60 text-[0.65rem]">
                        {pairIndex + 1}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          {pairs.length > 0 && !locked ? (
            <button
              type="button"
              onClick={() => onChange({ ...selection, pairs: [] })}
              className="flex items-center gap-1.5 justify-self-start text-sm font-extrabold text-ink-400 hover:text-ink-100"
            >
              <RotateCcw className="size-4" aria-hidden /> {t('clearPairs')}
            </button>
          ) : null}
        </div>
      ) : kind === 'sentence' && options.length > 0 ? (
        <div className="grid gap-4">
          <p className="text-sm font-bold text-ink-400">{t('buildSentence')}</p>
          <div
            aria-live="polite"
            className="flex min-h-[4.5rem] flex-wrap items-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed border-brand-400/50 bg-brand-500/5 p-3.5"
          >
            {sequenceIds.length === 0 ? (
              <span className="px-1 font-semibold text-ink-400">…</span>
            ) : (
              sequenceIds.map((id, index) => {
                const option = optionById(id);
                return (
                  <button
                    key={`${id}-${index}`}
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      onChange({
                        ...selection,
                        sequenceIds: sequenceIds.filter((_, i) => i !== index),
                      })
                    }
                    className="rounded-xl bg-[linear-gradient(180deg,#38bdf8,#0284c7)] px-3.5 py-2 font-extrabold text-white shadow-[0_3px_0_#075985] transition active:translate-y-0.5"
                  >
                    {option ? optionLabel(option, 'en') : id}
                  </button>
                );
              })
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {options.map((option) => {
              const id = idOf(option);
              const used = sequenceIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={used || locked}
                  aria-pressed={used}
                  onClick={() => onChange({ ...selection, sequenceIds: [...sequenceIds, id] })}
                  className={cn(
                    'rounded-xl border-2 px-3.5 py-2 font-extrabold transition active:scale-95',
                    used
                      ? 'border-night-700 bg-night-900 text-ink-400/40'
                      : 'border-night-600 bg-night-800 shadow-[0_3px_0_#04060f] hover:border-mint-400 hover:text-mint-300',
                  )}
                >
                  {optionLabel(option, 'en')}
                </button>
              );
            })}
          </div>
        </div>
      ) : options.length > 0 ? (
        <div
          role="radiogroup"
          aria-label={t('yourAnswer')}
          className={cn(
            'grid gap-2.5',
            options.every((option) => optionLabel(option, locale).length <= 28) &&
              'sm:grid-cols-2',
          )}
        >
          {options.map((option, optionIndex) => {
            const optionId = idOf(option) || String(optionIndex);
            const label = optionLabel(option, locale);
            const selected = selection.selectedOptionId === optionId;
            return (
              <button
                key={optionId}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={locked}
                onClick={() => onChange({ ...selection, selectedOptionId: optionId })}
                className={cn(
                  'group flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left font-bold leading-snug transition active:scale-[0.99]',
                  selected
                    ? 'border-brand-400 bg-brand-500/20 text-ink-100 shadow-[var(--shadow-glow)]'
                    : 'border-night-600 bg-night-800/80 hover:border-brand-400/60 hover:bg-night-700/80',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-xl text-sm font-black transition',
                    selected
                      ? 'bg-brand-500 text-white'
                      : 'border border-night-600 bg-night-900 text-ink-400 group-hover:text-brand-300',
                  )}
                >
                  {selected ? <Check className="size-4" strokeWidth={3.5} /> : 'ABCD'[optionIndex] ?? optionIndex + 1}
                </span>
                <span className="min-w-0 flex-1">{label}</span>
                <kbd
                  aria-hidden
                  className="hidden shrink-0 rounded-md border border-night-600 bg-night-950/70 px-1.5 py-0.5 text-[0.65rem] font-black text-ink-400 sm:block"
                >
                  {optionIndex + 1}
                </kbd>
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
            value={selection.textAnswer ?? ''}
            disabled={locked}
            onChange={(event) => onChange({ ...selection, textAnswer: event.target.value })}
            placeholder={t('typeAnswer')}
            autoComplete="off"
            className="h-14 text-lg font-bold"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Player hoàn chỉnh: thanh tiến độ đoạn + tim + đồng hồ, Kiểm tra khóa đáp án,
 * nộp cuối bài, màn kết quả sao/linh thạch/accuracy/combo + review đúng/sai.
 */
export function QuestionRunner({
  questions,
  hearts,
  unlimitedHearts,
  mode = 'lesson',
  exitHref,
  emptyMessage,
  finishLabel,
  onCheckAnswer,
  onSubmit,
  onFinish,
  onReplay,
}: {
  questions: ApiRecord[];
  hearts?: number;
  unlimitedHearts?: boolean;
  mode?: 'lesson' | 'game' | 'exam';
  exitHref: string;
  emptyMessage: string;
  finishLabel?: string;
  /**
   * Chấm từng câu qua backend (chỉ truyền khi có attemptId thật). Trả
   * CheckAnswerFeedback; thiếu prop → flow cũ ghi nhận rồi chấm ở submit.
   */
  onCheckAnswer?: (answer: RunnerAnswer) => Promise<unknown>;
  /** Nhận toàn bộ đáp án, trả SubmitAttemptResultDto (hoặc tương đương). */
  onSubmit: (answers: RunnerAnswer[]) => Promise<unknown>;
  onFinish?: (result: RunnerResult) => void;
  onReplay?: () => void;
}) {
  const t = useTranslations('learn');
  const tc = useTranslations('common');
  const tg = useTranslations('games');
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<AnswerSelection>({});
  const [answers, setAnswers] = useState<RunnerAnswer[]>([]);
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [feedback, setFeedback] = useState<CheckAnswerFeedback | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiRecord | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const questionStartedAt = useRef(Date.now());
  const finishedAt = useRef<number | null>(null);

  const question = questions[index];
  const isLast = index + 1 >= questions.length;
  const canCheck = question ? selectionComplete(question, selection) : false;

  useEffect(() => {
    if (result) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [result]);

  const buildAnswer = useCallback((): RunnerAnswer | null => {
    if (!question) return null;
    return {
      questionId: idOf(question),
      userAnswerJson: buildUserAnswerJson(selection),
      timeSpentSeconds: Math.max(
        1,
        Math.round((Date.now() - questionStartedAt.current) / 1000),
      ),
      display: selectionDisplay(question, selection, locale),
      selectedOptionId: selection.selectedOptionId,
    };
  }, [question, selection, locale]);

  const recordAnswer = useCallback(
    (answer: RunnerAnswer) => {
      setAnswers((prev) => [...prev.slice(0, index), answer]);
      setChecked(true);
    },
    [index],
  );

  /**
   * Bấm Kiểm tra: có onCheckAnswer (attemptId thật) → hỏi server, hiện
   * feedback và khóa đáp án. Lỗi mạng/server hoặc response thiếu isCorrect
   * → KHÔNG khóa, không suy luận đúng/sai, cho thử lại / đi tiếp không check.
   */
  const handleCheck = useCallback(async () => {
    if (!question || checked || checking) return;
    const answer = buildAnswer();
    if (!answer) return;
    if (!onCheckAnswer) {
      recordAnswer(answer);
      return;
    }
    setChecking(true);
    setCheckFailed(false);
    try {
      const parsed = parseCheckAnswerFeedback(await onCheckAnswer(answer));
      if (!parsed) throw new Error('check-answer: missing isCorrect');
      setFeedback(parsed);
      recordAnswer(answer);
    } catch {
      setCheckFailed(true);
    } finally {
      setChecking(false);
    }
  }, [question, checked, checking, buildAnswer, onCheckAnswer, recordAnswer]);

  /** Đi tiếp không kiểm tra sau khi check lỗi — server chấm ở submit như cũ. */
  const handleContinueWithoutCheck = useCallback(() => {
    if (checked || checking) return;
    const answer = buildAnswer();
    if (!answer) return;
    setCheckFailed(false);
    recordAnswer(answer);
  }, [checked, checking, buildAnswer, recordAnswer]);

  const handleNext = useCallback(async () => {
    if (!isLast) {
      setIndex(index + 1);
      setSelection({});
      setChecked(false);
      setFeedback(null);
      setCheckFailed(false);
      setSubmitError(null);
      questionStartedAt.current = Date.now();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const data = asRecord(await onSubmit(answers));
      finishedAt.current = elapsed;
      setResult(data);
      onFinish?.({
        total: num(data, 'totalQuestions') ?? questions.length,
        correct: num(data, 'correctCount', 'correct') ?? 0,
        lastFeedback: data,
      });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : tc('errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  }, [isLast, index, answers, onSubmit, onFinish, questions.length, elapsed, tc]);

  // Phím tắt: 1–4 chọn đáp án, Enter kiểm tra/tiếp tục.
  useEffect(() => {
    if (result || !question) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (event.key !== 'Enter') return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (checking) return;
        if (checked) void handleNext();
        else if (canCheck) void handleCheck();
        return;
      }
      if (!checked && !checking && /^[1-9]$/.test(event.key)) {
        const options = questionOptions(question);
        const option = options[Number(event.key) - 1];
        if (option && questionKind(question) !== 'match' && questionKind(question) !== 'sentence') {
          setSelection({ selectedOptionId: idOf(option) });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, question, checked, checking, canCheck, handleCheck, handleNext]);

  if (questions.length === 0) return <EmptyState message={emptyMessage} />;

  /* ---------- Màn kết quả + review ---------- */
  if (result) {
    const total = num(result, 'totalQuestions') ?? questions.length;
    const correct = num(result, 'correctCount', 'correct') ?? 0;
    const accuracy =
      num(result, 'scorePercent') ?? (total > 0 ? Math.round((correct / total) * 100) : 0);
    const stars = num(result, 'starsEarned', 'stars') ?? Math.round((accuracy / 100) * 3);
    const gems = num(result, 'spiritStonesEarned', 'gemsEarned', 'gems');
    const heartsLost = num(result, 'heartsLost');
    const heartsRemaining = num(result, 'heartsRemaining', 'hearts');
    const xp = num(result, 'xpEarned', 'experienceEarned', 'xp');
    const level = num(result, 'level');
    const score = correct * 100 + Math.max(0, 300 - (finishedAt.current ?? elapsed));
    const results = list(result, 'results', 'answers', 'details');
    let bestCombo = 0;
    let combo = 0;
    for (const item of results) {
      combo = bool(item, 'isCorrect', 'correct') ? combo + 1 : 0;
      bestCombo = Math.max(bestCombo, combo);
    }
    const unlocked = Array.isArray(result['unlockedAchievementCodes'])
      ? (result['unlockedAchievementCodes'] as unknown[]).map(String)
      : [];

    return (
      <div className="grid gap-6">
        <Card className="ec-pop relative overflow-hidden border-star-400/40">
          <span
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 size-80 -translate-x-1/2 rounded-full bg-star-400/20 blur-3xl"
          />
          <CardContent className="relative flex flex-col items-center gap-3 py-10 text-center">
            <Mascot
              mood={accuracy >= 60 ? 'cheer' : 'happy'}
              variant={accuracy >= 60 ? 'gold' : 'aqua'}
              className="ec-float size-32"
            />
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
              {accuracy >= 80 ? t('greatJob') : t('resultTitle')}
            </h2>
            <StarsRow
              value={stars}
              label={`${stars} ${tc('stars')}`}
              starClassName="size-11"
              className="gap-1.5"
            />
            <p className="max-w-md leading-relaxed text-ink-300">{t('resultDesc')}</p>

            <dl className="mt-3 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  icon: Trophy,
                  label: mode === 'game' ? tg('score') : tc('score'),
                  value: mode === 'game' ? String(score) : `${correct}/${total}`,
                  tone: 'text-star-300 border-star-400/30 bg-star-400/10',
                },
                {
                  icon: Zap,
                  label: t('accuracy'),
                  value: `${accuracy}%`,
                  tone: 'text-mint-300 border-mint-400/30 bg-mint-500/10',
                },
                {
                  icon: Timer,
                  label: t('timeSpent'),
                  value: formatClock(finishedAt.current ?? elapsed),
                  tone: 'text-brand-300 border-brand-400/30 bg-brand-500/10',
                },
                {
                  icon: Flame,
                  label: t('bestCombo'),
                  value: `x${bestCombo}`,
                  tone: 'text-coral-300 border-coral-400/30 bg-coral-500/10',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={cn('rounded-3xl border px-3 py-4', stat.tone)}
                >
                  <stat.icon className="mx-auto size-6" aria-hidden />
                  <dd className="mt-1.5 text-2xl font-black text-ink-100">{stat.value}</dd>
                  <dt className="text-[0.68rem] font-black uppercase tracking-wider text-ink-400">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap justify-center gap-2">
              {gems != null ? (
                <Badge variant="gem" className="px-3.5 py-1.5 text-sm">
                  <Gem className="size-4" aria-hidden /> +{gems} {tc('gems')}
                </Badge>
              ) : null}
              {xp != null ? (
                <Badge variant="brand" className="px-3.5 py-1.5 text-sm">
                  <Sparkles className="size-4" aria-hidden /> +{xp} {tc('xp')}
                </Badge>
              ) : null}
              {heartsLost != null && heartsLost > 0 ? (
                <Badge variant="heart" className="px-3.5 py-1.5 text-sm">
                  <Heart className="size-4" fill="currentColor" aria-hidden /> -{heartsLost}{' '}
                  {t('heartsLost')}
                  {heartsRemaining != null ? ` · ${heartsRemaining} ${t('heartsRemaining')}` : ''}
                </Badge>
              ) : heartsRemaining != null ? (
                <Badge variant="heart" className="px-3.5 py-1.5 text-sm">
                  <Heart className="size-4" fill="currentColor" aria-hidden /> {heartsRemaining}{' '}
                  {t('heartsRemaining')}
                </Badge>
              ) : null}
              {level != null ? (
                <Badge variant="star" className="px-3.5 py-1.5 text-sm">
                  <Star className="size-4" fill="currentColor" aria-hidden /> {t('levelNow')}:{' '}
                  {level}
                </Badge>
              ) : null}
            </div>

            {unlocked.length > 0 ? (
              <p role="status" className="flex items-center gap-2 font-extrabold text-star-300">
                <Trophy className="size-5" aria-hidden /> {t('achievementUnlocked')}
              </p>
            ) : null}

            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href={exitHref}>
                  {finishLabel ?? t('backToPath')} <ArrowRight aria-hidden />
                </Link>
              </Button>
              {onReplay ? (
                <Button size="lg" variant="secondary" onClick={onReplay}>
                  <RotateCcw aria-hidden /> {tc('playAgain')}
                </Button>
              ) : null}
              <Button asChild size="lg" variant="outline">
                <a href="#runner-review">{tc('review')}</a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <section id="runner-review" aria-labelledby="runner-review-heading" className="scroll-mt-24">
          <h2 id="runner-review-heading" className="mb-3.5 text-2xl font-black tracking-tight">
            {t('reviewTitle')}
          </h2>
          <ol className="grid gap-3">
            {questions.map((item, itemIndex) => {
              const itemResult =
                results.find((r) => str(r, 'questionId') === idOf(item)) ??
                results[itemIndex] ??
                {};
              const isCorrect = bool(itemResult, 'isCorrect', 'correct', 'isRight');
              const explanation =
                localStr(itemResult, locale, 'explanation') ??
                str(itemResult, 'feedback', 'message');
              const correctDisplay = correctAnswerDisplay(item, itemResult, locale);
              const yourDisplay = answers[itemIndex]?.display;
              return (
                <li key={idOf(item) || itemIndex}>
                  <Card
                    className={cn(
                      'overflow-hidden',
                      isCorrect === true && 'border-mint-400/50',
                      isCorrect === false && 'border-heart-500/50',
                    )}
                  >
                    <CardContent className="flex items-start gap-4 pt-5">
                      <Mascot
                        mood={isCorrect ? 'cheer' : 'sad'}
                        variant={isCorrect ? 'mint' : 'rose'}
                        className="hidden size-16 shrink-0 sm:block"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            'flex items-center gap-2 font-black',
                            isCorrect ? 'text-mint-300' : 'text-heart-400',
                          )}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="size-5" aria-hidden />
                          ) : (
                            <XCircle className="size-5" aria-hidden />
                          )}
                          {isCorrect ? t('correct') : t('incorrect')}
                          <span className="text-sm font-bold text-ink-400">
                            · {t('questionOf', { current: itemIndex + 1, total: questions.length })}
                          </span>
                        </p>
                        <p className="mt-1.5 font-bold leading-relaxed">
                          {questionPrompt(item, locale)}
                        </p>
                        {yourDisplay ? (
                          <p className="mt-1.5 text-sm text-ink-300">
                            <span className="font-extrabold text-ink-400">{t('yourChoice')}: </span>
                            {yourDisplay}
                          </p>
                        ) : null}
                        {!isCorrect && correctDisplay ? (
                          <p className="mt-1 text-sm font-bold text-mint-300">
                            {t('correctAnswer')}: {correctDisplay}
                          </p>
                        ) : null}
                        {explanation ? (
                          <p className="mt-2 rounded-2xl bg-night-800/80 px-3.5 py-2.5 text-sm leading-relaxed text-ink-300">
                            <span className="font-extrabold text-brand-300">
                              {t('explanation')}:{' '}
                            </span>
                            {explanation}
                          </p>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    );
  }

  if (!question) return <EmptyState message={emptyMessage} />;

  /* ---------- Màn chơi immersive ---------- */
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <div className="sticky top-[4.4rem] z-30 -mx-1 rounded-[1.6rem] border border-night-700/70 bg-night-950/85 px-3 py-2.5 backdrop-blur-xl sm:top-[4.6rem]">
        <div className="flex items-center gap-3">
          <Link
            href={exitHref}
            aria-label={tc('exit')}
            onClick={(event) => {
              if (answers.length > 0 && !window.confirm(t('exitConfirm'))) {
                event.preventDefault();
              }
            }}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-night-600 bg-night-800 text-ink-300 transition hover:border-heart-400 hover:text-heart-400"
          >
            <X className="size-5" aria-hidden />
          </Link>
          <div
            className="flex flex-1 gap-1.5"
            role="progressbar"
            aria-valuenow={index + (checked ? 1 : 0)}
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-label={t('questionOf', { current: index + 1, total: questions.length })}
          >
            {questions.map((_, segment) => (
              <span
                key={segment}
                aria-hidden
                className={cn(
                  'h-3 flex-1 rounded-full transition-all duration-500',
                  segment < index || (segment === index && checked)
                    ? 'bg-[linear-gradient(90deg,#0ea5e9,#2dd4bf)] shadow-[0_0_10px_rgb(45_212_191/0.55)]'
                    : segment === index
                      ? 'bg-brand-500/50'
                      : 'bg-night-700',
                )}
              />
            ))}
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-night-600 bg-night-800 px-2.5 py-1.5 text-sm font-black tabular-nums sm:flex">
            <Timer className="size-4 text-brand-300" aria-hidden />
            {formatClock(elapsed)}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-heart-400/30 bg-heart-500/10 px-2.5 py-1.5 text-sm font-black tabular-nums">
            <Heart className="size-4 text-heart-400" fill="currentColor" aria-hidden />
            <span className="sr-only">{tc('hearts')}: </span>
            {unlimitedHearts ? '∞' : (hearts ?? '—')}
          </span>
        </div>
        <p className="mt-1.5 px-1 text-xs font-extrabold uppercase tracking-wider text-ink-400">
          {t('questionOf', { current: index + 1, total: questions.length })}
          {mode === 'game' ? (
            <span className="ml-2 normal-case tracking-normal text-coral-300">
              · {tg('score')}: {answers.length * 100}
            </span>
          ) : null}
        </p>
      </div>

      <Card key={idOf(question) || index} className="ec-pop overflow-hidden">
        <CardContent className="pt-5 sm:pt-6">
          <QuestionCard
            question={question}
            selection={selection}
            onChange={setSelection}
            locked={checked || checking || submitting}
          />
        </CardContent>
      </Card>

      {submitError ? (
        <p
          role="alert"
          className="flex items-center gap-3 rounded-3xl border border-heart-500/40 bg-heart-500/10 px-4 py-3 font-semibold text-heart-400"
        >
          <XCircle className="size-5 shrink-0" aria-hidden /> {submitError}
        </p>
      ) : null}

      {checkFailed && !checked ? (
        <div
          role="alert"
          className="ec-pop flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-heart-500/40 bg-heart-500/10 px-4 py-3.5"
        >
          <Mascot mood="sad" variant="rose" className="size-16 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-lg font-black text-heart-400">
              <XCircle className="size-5" aria-hidden /> {t('checkFailed')}
            </p>
            <p className="text-sm leading-relaxed text-ink-300">{t('checkFailedDesc')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="lg"
              variant="secondary"
              disabled={checking || !canCheck}
              onClick={handleContinueWithoutCheck}
            >
              {t('continueWithoutCheck')}
            </Button>
            <Button size="lg" disabled={checking || !canCheck} onClick={() => void handleCheck()}>
              {checking ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> {t('checking')}
                </>
              ) : (
                <>
                  <RotateCcw aria-hidden /> {tc('retry')}
                </>
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {checked ? (
        <div
          role="status"
          className={cn(
            'ec-pop flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border px-4 py-3.5',
            feedback && !feedback.isCorrect
              ? 'border-heart-500/40 bg-gradient-to-r from-heart-500/15 to-coral-500/10'
              : 'border-mint-400/40 bg-gradient-to-r from-mint-500/15 to-brand-500/10',
          )}
        >
          <Mascot
            mood={feedback && !feedback.isCorrect ? 'sad' : 'cheer'}
            variant={feedback && !feedback.isCorrect ? 'rose' : 'mint'}
            className="ec-bob size-16 shrink-0"
          />
          <div className="min-w-0 flex-1">
            {feedback ? (
              <>
                <p
                  className={cn(
                    'flex items-center gap-2 text-lg font-black',
                    feedback.isCorrect ? 'text-mint-300' : 'text-heart-400',
                  )}
                >
                  {feedback.isCorrect ? (
                    <CheckCircle2 className="size-5" aria-hidden />
                  ) : (
                    <XCircle className="size-5" aria-hidden />
                  )}
                  {feedback.isCorrect ? t('correct') : t('incorrect')}
                </p>
                {(() => {
                  const correctDisplay = correctAnswerDisplayFromJson(
                    question,
                    feedback.correctAnswerJson,
                    locale,
                  );
                  const explanation = checkExplanation(feedback, locale);
                  return (
                    <>
                      {correctDisplay ? (
                        <p className="mt-1 text-sm font-bold text-mint-300">
                          {t('correctAnswer')}: {correctDisplay}
                        </p>
                      ) : null}
                      {explanation ? (
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-300">
                          <span className="font-extrabold text-brand-300">
                            {t('explanation')}:{' '}
                          </span>
                          {explanation}
                        </p>
                      ) : null}
                    </>
                  );
                })()}
                <p className="mt-1.5 text-sm text-ink-400">
                  {feedback.checkedCount != null && feedback.totalQuestions != null
                    ? t('checkedProgress', {
                        checked: feedback.checkedCount,
                        correct: feedback.correctCount ?? 0,
                        total: feedback.totalQuestions,
                      })
                    : t('answerLocked')}
                </p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-lg font-black text-mint-300">
                  <CheckCircle2 className="size-5" aria-hidden /> {t('recorded')}
                </p>
                <p className="text-sm leading-relaxed text-ink-300">
                  {isLast ? t('finishSubmit') : t('recordedDesc')}
                </p>
              </>
            )}
          </div>
          <Button size="lg" disabled={submitting} onClick={() => void handleNext()} autoFocus>
            {submitting ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> {t('submitting')}
              </>
            ) : isLast ? (
              <>
                {t('finishSubmit')} <Trophy aria-hidden />
              </>
            ) : (
              <>
                {t('next')} <ArrowRight aria-hidden />
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-sm font-semibold text-ink-400 sm:block">
            <kbd className="rounded-md border border-night-600 bg-night-800 px-1.5 py-0.5 text-xs font-black">
              1–4
            </kbd>{' '}
            ·{' '}
            <kbd className="rounded-md border border-night-600 bg-night-800 px-1.5 py-0.5 text-xs font-black">
              Enter
            </kbd>
          </p>
          <Button
            size="xl"
            variant="mint"
            disabled={!canCheck || checking}
            aria-busy={checking}
            onClick={() => void handleCheck()}
            className="flex-1 sm:flex-none sm:min-w-56"
          >
            {checking ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> {t('checking')}
              </>
            ) : (
              <>
                {t('check')} <Check strokeWidth={3} aria-hidden />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
