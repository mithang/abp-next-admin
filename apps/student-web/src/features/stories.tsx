'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CalendarHeart,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  Gem,
  Headphones,
  Languages,
  ListOrdered,
  MessageCircle,
  PartyPopper,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  Trophy,
  Turtle,
  Volume2,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress, Skeleton } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { Link } from '@/i18n/navigation';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, bool, list, num, str, type ApiRecord } from '@/lib/api/types';
import { cn, formatNumber } from '@/lib/utils';

/**
 * Truyện tương tác & nghe hằng ngày (B12) — kiểu Duolingo Stories / Cake / Monkey:
 * thư viện truyện theo học đoạn + truyện hôm nay, player bong bóng thoại theo vai
 * (hiện dần từng đoạn, TTS từng vai, nghe toàn bộ highlight, bản dịch, từ vựng),
 * rồi quiz hiểu bài chấm ở server để nhận XP/linh thạch.
 * Contract: GET stories, GET stories/daily, GET stories/{id},
 * POST stories/{id}/complete {answers:number[]}.
 */

// ---------- Kiểu + helper thuần (có test) ----------

export interface StorySummary {
  id: string;
  titleVi?: string;
  titleEn?: string;
  stage?: number;
  level?: string;
  summaryVi?: string;
  summaryEn?: string;
  coverIcon?: string;
  estimatedMinutes?: number;
  xpReward?: number;
  spiritStoneReward?: number;
  isPublished?: boolean;
  isDailyToday?: boolean;
  sortOrder?: number;
  bubbleCount?: number;
  questionCount?: number;
  myBestScore?: number;
  myCompleted?: boolean;
  completionCount?: number;
}

export interface StoryBubble {
  role: string;
  textEn: string;
  textVi?: string;
  ttsText?: string;
  voicePitch?: number;
  voiceRate?: number;
}

export interface StoryVocab {
  word: string;
  phonetic?: string;
  meaningVi?: string;
  exampleEn?: string;
}

export interface StoryQuestion {
  questionVi?: string;
  questionEn?: string;
  options: string[];
}

export interface StoryDetail extends StorySummary {
  script: StoryBubble[];
  vocabulary: StoryVocab[];
  questions: StoryQuestion[];
}

export interface StoryCompleteResult {
  score?: number;
  totalQuestions?: number;
  correctCount?: number;
  xpAwarded?: number;
  spiritStoneAwarded?: number;
  alreadyCompleted?: boolean;
  bestScore?: number;
  passed?: boolean;
}

export function parseStorySummary(record: ApiRecord): StorySummary {
  return {
    id: str(record, 'id') ?? '',
    titleVi: str(record, 'titleVi'),
    titleEn: str(record, 'titleEn'),
    stage: num(record, 'stage'),
    level: str(record, 'level'),
    summaryVi: str(record, 'summaryVi'),
    summaryEn: str(record, 'summaryEn'),
    coverIcon: str(record, 'coverIcon'),
    estimatedMinutes: num(record, 'estimatedMinutes'),
    xpReward: num(record, 'xpReward'),
    spiritStoneReward: num(record, 'spiritStoneReward'),
    isPublished: bool(record, 'isPublished'),
    isDailyToday: bool(record, 'isDailyToday'),
    sortOrder: num(record, 'sortOrder'),
    bubbleCount: num(record, 'bubbleCount'),
    questionCount: num(record, 'questionCount'),
    myBestScore: num(record, 'myBestScore'),
    myCompleted: bool(record, 'myCompleted'),
    completionCount: num(record, 'completionCount'),
  };
}

/** Danh sách truyện: bỏ bản chưa xuất bản / thiếu id, sắp theo sortOrder rồi học đoạn. */
export function parseStories(payload: unknown): { totalCount: number; items: StorySummary[] } {
  const items = asList(payload)
    .map(parseStorySummary)
    .filter((story) => story.id !== '' && story.isPublished !== false)
    .sort(
      (a, b) =>
        (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        (a.stage ?? 99) - (b.stage ?? 99),
    );
  const total = num(asRecord(payload), 'totalCount');
  return { totalCount: total ?? items.length, items };
}

export function parseStoryDetail(payload: unknown): StoryDetail {
  const record = asRecord(payload);
  const script = list(record, 'script')
    .map((bubble) => ({
      role: str(bubble, 'role') ?? '',
      textEn: str(bubble, 'textEn') ?? '',
      textVi: str(bubble, 'textVi'),
      ttsText: str(bubble, 'ttsText'),
      voicePitch: num(bubble, 'voicePitch'),
      voiceRate: num(bubble, 'voiceRate'),
    }))
    .filter((bubble) => bubble.textEn !== '' || (bubble.ttsText ?? '') !== '');
  const vocabulary = list(record, 'vocabulary')
    .map((item) => ({
      word: str(item, 'word') ?? '',
      phonetic: str(item, 'phonetic'),
      meaningVi: str(item, 'meaningVi'),
      exampleEn: str(item, 'exampleEn'),
    }))
    .filter((item) => item.word !== '');
  const questions = list(record, 'questions')
    .map((item) => ({
      questionVi: str(item, 'questionVi'),
      questionEn: str(item, 'questionEn'),
      options: Array.isArray(item['options'])
        ? (item['options'] as unknown[]).filter(
            (option): option is string => typeof option === 'string' && option.trim() !== '',
          )
        : [],
    }))
    .filter((item) => item.options.length > 0);
  return { ...parseStorySummary(record), script, vocabulary, questions };
}

export function parseStoryCompleteResult(payload: unknown): StoryCompleteResult {
  const record = asRecord(payload);
  return {
    score: num(record, 'score'),
    totalQuestions: num(record, 'totalQuestions'),
    correctCount: num(record, 'correctCount'),
    xpAwarded: num(record, 'xpAwarded'),
    spiritStoneAwarded: num(record, 'spiritStoneAwarded'),
    alreadyCompleted: bool(record, 'alreadyCompleted'),
    bestScore: num(record, 'bestScore'),
    passed: bool(record, 'passed'),
  };
}

/** Học đoạn 1..4 → khóa messages stage1..stage4; lạ/thiếu → undefined. */
export function stageKey(stage: number | undefined): string | undefined {
  return stage != null && stage >= 1 && stage <= 4 ? `stage${stage}` : undefined;
}

export function storyTitle(story: StorySummary, locale: string): string {
  return (
    (locale === 'en' ? story.titleEn ?? story.titleVi : story.titleVi ?? story.titleEn) ?? '—'
  );
}

export function storySummaryText(story: StorySummary, locale: string): string | undefined {
  return locale === 'en' ? story.summaryEn ?? story.summaryVi : story.summaryVi ?? story.summaryEn;
}

/**
 * Vai thoại → phía bong bóng + tông màu theo thứ tự xuất hiện đầu tiên:
 * vai đầu bên trái, vai thứ hai bên phải, vai thêm luân phiên phía/màu.
 */
export function roleLayout(script: StoryBubble[]): Map<string, { side: 'left' | 'right'; tone: number }> {
  const layout = new Map<string, { side: 'left' | 'right'; tone: number }>();
  for (const bubble of script) {
    const role = bubble.role.trim();
    if (!layout.has(role)) {
      const index = layout.size;
      layout.set(role, { side: index % 2 === 0 ? 'left' : 'right', tone: index % 4 });
    }
  }
  return layout;
}

export function answeredCount(answers: (number | null)[]): number {
  return answers.filter((answer) => answer != null).length;
}

export function isQuizComplete(answers: (number | null)[], total: number): boolean {
  return answers.length >= total && answeredCount(answers) >= total;
}

/** Payload nộp bài: câu chưa trả lời (không nên xảy ra) gửi -1 để server chấm sai. */
export function buildCompleteAnswers(answers: (number | null)[], total: number): number[] {
  return Array.from({ length: total }, (_, index) => answers[index] ?? -1);
}

/** Truyện tiếp theo: ưu tiên truyện chưa hoàn thành khác truyện hiện tại. */
export function pickNextStory(items: StorySummary[], currentId: string): StorySummary | undefined {
  const others = items.filter((story) => story.id !== currentId);
  return others.find((story) => !story.myCompleted) ?? others[0];
}

/** coverIcon backend có thể là emoji ngắn hoặc tên icon — emoji hiện thẳng, còn lại dùng icon sách. */
export function coverEmoji(coverIcon: string | undefined): string | undefined {
  const value = coverIcon?.trim();
  if (!value) return undefined;
  return /^[a-z0-9 _-]+$/i.test(value) ? undefined : value;
}

// ---------- TTS (speechSynthesis en-US, pitch/rate theo vai) ----------

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Phát một đoạn TTS; trả false nếu trình duyệt không hỗ trợ. speedFactor: 0.75 chậm / 1 thường. */
function speakLine(
  text: string,
  options: { pitch?: number; rate?: number; speedFactor: number; onEnd: () => void },
): boolean {
  if (!ttsSupported() || text.trim() === '') {
    options.onEnd();
    return false;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.pitch = clamp(options.pitch ?? 1, 0.5, 2);
  utterance.rate = clamp((options.rate ?? 1) * options.speedFactor, 0.4, 1.6);
  utterance.onend = options.onEnd;
  utterance.onerror = options.onEnd;
  window.speechSynthesis.speak(utterance);
  return true;
}

function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

// ---------- Mảnh UI dùng chung ----------

const STAGE_GRADIENTS: Record<number, string> = {
  1: 'from-mint-500/35 via-brand-500/20 to-night-900',
  2: 'from-brand-500/40 via-gem-500/20 to-night-900',
  3: 'from-gem-500/40 via-coral-500/20 to-night-900',
  4: 'from-coral-500/40 via-star-400/20 to-night-900',
};

function CoverArt({ story, className }: { story: StorySummary; className?: string }) {
  const emoji = coverEmoji(story.coverIcon);
  return (
    <div
      aria-hidden
      className={cn(
        'relative grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br',
        STAGE_GRADIENTS[story.stage ?? 2] ?? STAGE_GRADIENTS[2],
        className,
      )}
    >
      <span className="absolute -left-4 -top-6 size-20 rounded-full bg-white/10 blur-xl" />
      <span className="absolute -bottom-8 -right-2 size-24 rounded-full bg-brand-400/25 blur-2xl" />
      <Star className="absolute left-3 top-3 size-3.5 text-star-300/80" fill="currentColor" />
      <Star className="absolute bottom-3 right-4 size-2.5 text-star-300/60" fill="currentColor" />
      {emoji ? (
        <span className="ec-float relative text-6xl drop-shadow-[0_10px_18px_rgb(0_0_0/0.45)]">
          {emoji}
        </span>
      ) : (
        <BookOpenText className="ec-float relative size-16 text-brand-300 drop-shadow-[0_10px_18px_rgb(0_0_0/0.45)]" />
      )}
    </div>
  );
}

function RewardChips({ story }: { story: StorySummary }) {
  const t = useTranslations('stories');
  const locale = useLocale();
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {story.xpReward != null ? (
        <Badge variant="brand">
          <Zap aria-hidden /> {t('xpReward', { count: formatNumber(story.xpReward, locale) })}
        </Badge>
      ) : null}
      {story.spiritStoneReward != null ? (
        <Badge variant="gem">
          <Gem aria-hidden />{' '}
          {t('stoneReward', { count: formatNumber(story.spiritStoneReward, locale) })}
        </Badge>
      ) : null}
    </span>
  );
}

function StoryMeta({ story }: { story: StorySummary }) {
  const t = useTranslations('stories');
  const locale = useLocale();
  const key = stageKey(story.stage);
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-ink-400">
      {key ? <span className="text-brand-300">{t(key)}</span> : null}
      {story.level ? <span>{t('level', { level: story.level })}</span> : null}
      {story.estimatedMinutes != null ? (
        <span className="inline-flex items-center gap-1">
          <Clock3 className="size-3.5" aria-hidden />
          {t('minutes', { count: formatNumber(story.estimatedMinutes, locale) })}
        </span>
      ) : null}
      {story.bubbleCount != null ? (
        <span className="inline-flex items-center gap-1">
          <MessageCircle className="size-3.5" aria-hidden />
          {t('bubbles', { count: formatNumber(story.bubbleCount, locale) })}
        </span>
      ) : null}
      {story.questionCount != null ? (
        <span className="inline-flex items-center gap-1">
          <CircleHelp className="size-3.5" aria-hidden />
          {t('questionsCount', { count: formatNumber(story.questionCount, locale) })}
        </span>
      ) : null}
    </span>
  );
}

function StoryCard({ story }: { story: StorySummary }) {
  const t = useTranslations('stories');
  const locale = useLocale();
  const summary = storySummaryText(story, locale);
  return (
    <Card className="group overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-brand-400/50">
      <CoverArt story={story} className="h-36 w-full" />
      <CardContent className="grid gap-2.5 pt-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {story.isDailyToday ? (
            <Badge variant="star">
              <CalendarHeart aria-hidden /> {t('todayBadge')}
            </Badge>
          ) : null}
          {story.myCompleted ? (
            <Badge variant="mint">
              <CheckCircle2 aria-hidden /> {t('completedBadge')}
              {story.myBestScore != null
                ? ` · ${t('bestScore', { score: formatNumber(story.myBestScore, locale) })}`
                : ''}
            </Badge>
          ) : null}
        </div>
        <h3 className="text-lg font-black leading-snug tracking-tight">
          {storyTitle(story, locale)}
        </h3>
        {summary ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-ink-400">{summary}</p>
        ) : null}
        <StoryMeta story={story} />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <RewardChips story={story} />
          <Button asChild size="sm" variant={story.myCompleted ? 'secondary' : 'mint'}>
            <Link href={`/stories/${story.id}`}>
              <Play aria-hidden /> {story.myCompleted ? t('readAgain') : t('readNow')}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Thư viện truyện ----------

export function StoriesLibraryFeature() {
  const t = useTranslations('stories');
  const locale = useLocale();
  const [stage, setStage] = useState<number | undefined>(undefined);

  const listQuery = useQuery({ queryKey: ['stories'], queryFn: () => endpoints.stories() });
  const dailyQuery = useQuery({
    queryKey: ['stories-daily'],
    queryFn: endpoints.storyDaily,
    retry: false,
  });

  const { items } = useMemo(() => parseStories(listQuery.data), [listQuery.data]);
  const daily = useMemo(() => {
    const fromDaily = dailyQuery.data ? parseStoryDetail(dailyQuery.data) : undefined;
    if (fromDaily?.id) return fromDaily;
    return items.find((story) => story.isDailyToday);
  }, [dailyQuery.data, items]);

  const filtered = stage == null ? items : items.filter((story) => story.stage === stage);
  const completed = items.filter((story) => story.myCompleted).length;
  const stageCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const story of items) {
      if (story.stage != null) counts.set(story.stage, (counts.get(story.stage) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  return (
    <div className="grid gap-6">
      <PageHeader
        icon={BookOpenText}
        tone="violet"
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
      />

      {listQuery.isPending ? (
        <LoadingState rows={4} />
      ) : listQuery.isError ? (
        <ErrorState error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <>
          {/* Truyện hôm nay nổi bật */}
          {dailyQuery.isPending && !daily ? (
            <Skeleton className="h-52 w-full" />
          ) : daily ? (
            <Card className="ec-rise overflow-hidden border-star-400/40">
              <div className="grid sm:grid-cols-[16rem_1fr]">
                <CoverArt story={daily} className="h-44 w-full sm:h-full sm:min-h-56" />
                <CardContent className="relative grid content-center gap-3 py-6">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-star-400/15 blur-3xl"
                  />
                  <div className="relative flex flex-wrap items-center gap-2">
                    <Badge variant="star">
                      <CalendarHeart aria-hidden /> {t('dailyBadge')}
                    </Badge>
                    {daily.myCompleted ? (
                      <Badge variant="mint">
                        <CheckCircle2 aria-hidden /> {t('completedBadge')}
                        {daily.myBestScore != null
                          ? ` · ${t('bestScore', { score: formatNumber(daily.myBestScore, locale) })}`
                          : ''}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">
                        {storyTitle(daily, locale)}
                      </h2>
                      {storySummaryText(daily, locale) ? (
                        <p className="mt-1.5 max-w-xl leading-relaxed text-ink-300">
                          {storySummaryText(daily, locale)}
                        </p>
                      ) : null}
                    </div>
                    <Mascot mood="cheer" variant="gold" className="ec-float hidden size-24 shrink-0 sm:block" />
                  </div>
                  <StoryMeta story={daily} />
                  <div className="relative flex flex-wrap items-center gap-3">
                    <Button asChild size="lg" variant="star">
                      <Link href={`/stories/${daily.id}`}>
                        <Headphones aria-hidden /> {t('dailyCta')}
                      </Link>
                    </Button>
                    <RewardChips story={daily} />
                  </div>
                  <p className="relative text-sm font-semibold text-ink-400">{t('mascotLibrary')}</p>
                </CardContent>
              </div>
            </Card>
          ) : null}

          {/* Tiến độ + lọc học đoạn */}
          {items.length > 0 ? (
            <Card>
              <CardContent className="grid gap-4 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 font-black">
                    <Trophy className="size-5 text-star-400" aria-hidden /> {t('progressTitle')}
                  </p>
                  <p className="text-sm font-bold text-ink-300">
                    {t('progressDesc', { done: completed, total: items.length })}
                  </p>
                </div>
                <Progress
                  value={items.length ? (completed / items.length) * 100 : 0}
                  label={t('progressTitle')}
                />
                <div className="flex flex-wrap gap-2" role="group" aria-label={t('libraryTitle')}>
                  {[undefined, 1, 2, 3, 4].map((value) => (
                    <button
                      key={value ?? 'all'}
                      type="button"
                      aria-pressed={stage === value}
                      onClick={() => setStage(value)}
                      className={cn(
                        'rounded-full border-2 px-4 py-2 text-sm font-extrabold transition',
                        stage === value
                          ? 'border-brand-400 bg-brand-500/20 text-brand-300 shadow-[0_0_18px_rgb(56_189_248/0.35)]'
                          : 'border-night-600 bg-night-900/60 text-ink-300 hover:border-brand-400/60 hover:text-ink-100',
                      )}
                    >
                      {value == null ? t('filterAll') : t(`stage${value}`)}
                      <span className="ml-1.5 tabular-nums opacity-75">
                        {value == null ? items.length : (stageCounts.get(value) ?? 0)}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <section aria-label={t('libraryTitle')}>
            <SectionTitle
              icon={BookOpenText}
              tone="violet"
              action={
                <Badge variant="brand">{t('libraryCount', { count: filtered.length })}</Badge>
              }
            >
              {t('libraryTitle')}
            </SectionTitle>
            {filtered.length === 0 ? (
              <EmptyState message={items.length === 0 ? t('emptyAll') : t('empty')} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((story) => (
                  <StoryCard key={story.id} story={story} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

// ---------- Player truyện ----------

/** Vai người kể chuyện → bong bóng giữa trang, không tính vào hai phía thoại. */
export function isNarratorRole(role: string): boolean {
  return /narrator|storyteller|người kể/i.test(role.trim());
}

const ROLE_TONES = [
  {
    avatar: 'from-brand-400 to-brand-600',
    bubble: 'border-brand-400/40 bg-brand-500/15',
    name: 'text-brand-300',
    ring: 'ring-brand-400/70',
  },
  {
    avatar: 'from-mint-400 to-mint-600',
    bubble: 'border-mint-400/40 bg-mint-500/15',
    name: 'text-mint-300',
    ring: 'ring-mint-400/70',
  },
  {
    avatar: 'from-gem-400 to-gem-600',
    bubble: 'border-gem-400/40 bg-gem-500/15',
    name: 'text-gem-300',
    ring: 'ring-gem-400/70',
  },
  {
    avatar: 'from-coral-400 to-coral-600',
    bubble: 'border-coral-400/40 bg-coral-500/15',
    name: 'text-coral-300',
    ring: 'ring-coral-400/70',
  },
] as const;

type Phase = 'reading' | 'quiz' | 'result';

export function StoryPlayerFeature({ storyId }: { storyId: string }) {
  const t = useTranslations('stories');
  const locale = useLocale();
  const queryClient = useQueryClient();

  const storyQuery = useQuery({
    queryKey: ['story', storyId],
    queryFn: () => endpoints.story(storyId),
  });
  const listQuery = useQuery({ queryKey: ['stories'], queryFn: () => endpoints.stories() });
  const story = useMemo(
    () => (storyQuery.data ? parseStoryDetail(storyQuery.data) : undefined),
    [storyQuery.data],
  );
  const nextStory = useMemo(
    () => pickNextStory(parseStories(listQuery.data).items, storyId),
    [listQuery.data, storyId],
  );

  const [phase, setPhase] = useState<Phase>('reading');
  const [revealed, setRevealed] = useState(1);
  const [showTranslation, setShowTranslation] = useState(locale !== 'en');
  const [slow, setSlow] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [result, setResult] = useState<StoryCompleteResult | undefined>();
  const [ttsOk, setTtsOk] = useState(true);

  const playToken = useRef(0);
  const speedRef = useRef(1);
  speedRef.current = slow ? 0.75 : 1;
  const bubbleRefs = useRef<(HTMLLIElement | null)[]>([]);
  const quizRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTtsOk(ttsSupported());
  }, []);

  // Đổi truyện → reset toàn bộ trạng thái đọc/quiz, dừng TTS đang phát.
  useEffect(() => {
    playToken.current += 1;
    stopSpeaking();
    setPhase('reading');
    setRevealed(1);
    setSpeakingIndex(null);
    setPlayingAll(false);
    setAnswers([]);
    setCurrentQuestion(0);
    setResult(undefined);
  }, [storyId]);

  useEffect(
    () => () => {
      playToken.current += 1;
      stopSpeaking();
    },
    [],
  );

  const stopPlayback = useCallback(() => {
    playToken.current += 1;
    stopSpeaking();
    setSpeakingIndex(null);
    setPlayingAll(false);
    setSpeakingWord(null);
  }, []);

  const script = story?.script ?? [];
  const totalBubbles = script.length;
  const shownCount = Math.min(revealed, totalBubbles);
  const layout = useMemo(
    () => roleLayout(script.filter((bubble) => !isNarratorRole(bubble.role))),
    [script],
  );

  const playBubble = useCallback(
    (index: number) => {
      const bubble = script[index];
      if (!bubble) return;
      stopPlayback();
      const token = playToken.current;
      setSpeakingIndex(index);
      speakLine(bubble.ttsText ?? bubble.textEn, {
        pitch: bubble.voicePitch,
        rate: bubble.voiceRate,
        speedFactor: speedRef.current,
        onEnd: () => {
          if (playToken.current === token) setSpeakingIndex(null);
        },
      });
    },
    [script, stopPlayback],
  );

  const playAll = useCallback(() => {
    if (totalBubbles === 0) return;
    stopPlayback();
    const token = playToken.current;
    setRevealed(totalBubbles);
    setPlayingAll(true);
    const step = (index: number) => {
      if (playToken.current !== token) return;
      const bubble = script[index];
      if (!bubble) {
        setSpeakingIndex(null);
        setPlayingAll(false);
        return;
      }
      setSpeakingIndex(index);
      bubbleRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      speakLine(bubble.ttsText ?? bubble.textEn, {
        pitch: bubble.voicePitch,
        rate: bubble.voiceRate,
        speedFactor: speedRef.current,
        onEnd: () => step(index + 1),
      });
    };
    step(0);
  }, [script, stopPlayback, totalBubbles]);

  const completeMutation = useMutation({
    mutationFn: (payload: number[]) => endpoints.completeStory(storyId, payload),
    onSuccess: (data) => {
      stopPlayback();
      setResult(parseStoryCompleteResult(data));
      setPhase('result');
      void queryClient.invalidateQueries({ queryKey: ['stories'] });
      void queryClient.invalidateQueries({ queryKey: ['stories-daily'] });
      void queryClient.invalidateQueries({ queryKey: ['story', storyId] });
      void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  if (storyQuery.isPending) return <LoadingState rows={4} />;
  if (storyQuery.isError || !story) {
    return (
      <div className="grid gap-4">
        <ErrorState error={storyQuery.error} onRetry={() => void storyQuery.refetch()} />
        <div className="justify-self-center">
          <Button asChild variant="secondary">
            <Link href="/stories">
              <ArrowLeft aria-hidden /> {t('backToLibrary')}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const questions = story.questions;
  const quizAnswers =
    answers.length === questions.length ? answers : questions.map((_, i) => answers[i] ?? null);
  const quizComplete = isQuizComplete(quizAnswers, questions.length);
  const question = questions[currentQuestion];
  const allRevealed = shownCount >= totalBubbles;

  const startQuiz = () => {
    stopPlayback();
    setAnswers(questions.map((_, i) => answers[i] ?? null));
    setCurrentQuestion(0);
    setPhase('quiz');
    requestAnimationFrame(() =>
      quizRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const submit = () => {
    completeMutation.mutate(buildCompleteAnswers(quizAnswers, questions.length));
  };

  const readAgain = () => {
    stopPlayback();
    setPhase('reading');
    setRevealed(1);
    setAnswers([]);
    setCurrentQuestion(0);
    setResult(undefined);
    completeMutation.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const passed =
    result?.passed ??
    (result?.correctCount != null && result?.totalQuestions
      ? result.correctCount / result.totalQuestions >= 0.6
      : true);

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/stories">
            <ArrowLeft aria-hidden /> {t('backToLibrary')}
          </Link>
        </Button>
      </div>

      {/* Đầu truyện */}
      <Card className="ec-rise overflow-hidden">
        <div className="grid sm:grid-cols-[11rem_1fr]">
          <CoverArt story={story} className="h-36 w-full sm:h-full sm:min-h-44" />
          <CardContent className="grid content-center gap-2.5 py-5">
            <div className="flex flex-wrap items-center gap-1.5">
              {story.isDailyToday ? (
                <Badge variant="star">
                  <CalendarHeart aria-hidden /> {t('dailyBadge')}
                </Badge>
              ) : null}
              {story.myCompleted ? (
                <Badge variant="mint">
                  <CheckCircle2 aria-hidden /> {t('completedBadge')}
                  {story.myBestScore != null
                    ? ` · ${t('bestScore', { score: formatNumber(story.myBestScore, locale) })}`
                    : ''}
                </Badge>
              ) : null}
            </div>
            <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">
              {storyTitle(story, locale)}
            </h1>
            {storySummaryText(story, locale) ? (
              <p className="leading-relaxed text-ink-300">{storySummaryText(story, locale)}</p>
            ) : null}
            <StoryMeta
              story={{
                ...story,
                bubbleCount: story.bubbleCount ?? totalBubbles,
                questionCount: story.questionCount ?? questions.length,
              }}
            />
            <RewardChips story={story} />
          </CardContent>
        </div>
      </Card>

      {!ttsOk ? (
        <p
          role="note"
          className="rounded-2xl border border-star-400/40 bg-star-400/10 px-4 py-3 text-sm font-semibold text-star-300"
        >
          {t('ttsUnsupported')}
        </p>
      ) : null}

      {phase === 'result' && result ? (
        <Card className="ec-rise overflow-hidden border-mint-400/40">
          <CardContent className="relative grid justify-items-center gap-4 py-8 text-center">
            <span
              aria-hidden
              className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-mint-500/20 blur-3xl"
            />
            <Mascot
              mood={passed ? 'cheer' : 'happy'}
              variant={passed ? 'mint' : 'aqua'}
              className="ec-float relative size-32"
            />
            <div className="relative">
              <h2 className="flex items-center justify-center gap-2 text-3xl font-black tracking-tight">
                <PartyPopper className="size-7 text-star-400" aria-hidden /> {t('resultTitle')}
              </h2>
              <p className="mt-1 font-semibold text-ink-300">
                {passed ? t('resultPassed') : t('resultRetry')} {t('mascotResult')}
              </p>
            </div>
            <div className="relative grid w-full max-w-md grid-cols-3 gap-3">
              <div className="rounded-3xl border border-brand-400/40 bg-brand-500/10 px-3 py-4">
                <p className="text-3xl font-black tabular-nums text-brand-300">
                  {result.score != null ? formatNumber(result.score, locale) : '—'}
                </p>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-wide text-ink-400">
                  {t('resultScore')}
                </p>
                {result.correctCount != null && result.totalQuestions != null ? (
                  <p className="mt-0.5 text-xs font-bold text-ink-300">
                    {t('correctCount', {
                      correct: result.correctCount,
                      total: result.totalQuestions,
                    })}
                  </p>
                ) : null}
              </div>
              <div className="rounded-3xl border border-star-400/40 bg-star-400/10 px-3 py-4">
                <p className="flex items-center justify-center gap-1 text-3xl font-black tabular-nums text-star-300">
                  <Zap className="size-6" aria-hidden />+
                  {formatNumber(result.xpAwarded ?? 0, locale)}
                </p>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-wide text-ink-400">
                  {t('xpAwarded')}
                </p>
              </div>
              <div className="rounded-3xl border border-gem-400/40 bg-gem-500/10 px-3 py-4">
                <p className="flex items-center justify-center gap-1 text-3xl font-black tabular-nums text-gem-300">
                  <Gem className="size-6" aria-hidden />+
                  {formatNumber(result.spiritStoneAwarded ?? 0, locale)}
                </p>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-wide text-ink-400">
                  {t('stonesAwarded')}
                </p>
              </div>
            </div>
            {result.bestScore != null ? (
              <Badge variant="star">
                <Trophy aria-hidden /> {t('bestScoreLabel')}:{' '}
                {formatNumber(result.bestScore, locale)}
              </Badge>
            ) : null}
            {result.alreadyCompleted ? (
              <p className="relative max-w-md text-sm font-semibold leading-relaxed text-ink-300">
                {t('alreadyCompleted')}
              </p>
            ) : null}
            <div className="relative flex flex-wrap justify-center gap-2.5">
              <Button variant="secondary" size="lg" onClick={readAgain}>
                <RotateCcw aria-hidden /> {t('readAgain')}
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/stories">
                  <BookOpenText aria-hidden /> {t('backToLibrary')}
                </Link>
              </Button>
              {nextStory ? (
                <Button asChild variant="mint" size="lg">
                  <Link href={`/stories/${nextStory.id}`}>
                    {t('nextStory')} <ArrowRight aria-hidden />
                  </Link>
                </Button>
              ) : null}
            </div>
            {nextStory ? (
              <p className="relative text-sm font-bold text-ink-400">
                {storyTitle(nextStory, locale)}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : phase === 'quiz' ? (
        <div ref={quizRef} className="scroll-mt-24">
          <Card className="ec-rise overflow-hidden">
            <CardContent className="grid gap-5 py-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-2xl font-black tracking-tight">
                    <CircleHelp className="size-6 text-gem-300" aria-hidden /> {t('quizTitle')}
                  </h2>
                  <p className="mt-0.5 text-sm font-semibold text-ink-400">{t('quizSubtitle')}</p>
                </div>
                <Mascot mood="think" variant="violet" className="size-16" />
              </div>
              <div className="grid gap-1.5">
                <div className="flex justify-between text-xs font-extrabold text-ink-400">
                  <span>
                    {t('questionOf', {
                      current: Math.min(currentQuestion + 1, questions.length),
                      total: questions.length,
                    })}
                  </span>
                  <span>
                    {t('answeredCount', {
                      count: answeredCount(quizAnswers),
                      total: questions.length,
                    })}
                  </span>
                </div>
                <Progress
                  value={questions.length ? (answeredCount(quizAnswers) / questions.length) * 100 : 0}
                  label={t('quizTitle')}
                />
              </div>

              {question ? (
                <fieldset className="grid gap-3">
                  <legend className="mb-1 text-lg font-black leading-snug">
                    {(locale === 'en'
                      ? question.questionEn ?? question.questionVi
                      : question.questionVi ?? question.questionEn) ?? '—'}
                  </legend>
                  {question.options.map((option, optionIndex) => {
                    const selected = quizAnswers[currentQuestion] === optionIndex;
                    return (
                      <button
                        key={optionIndex}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setAnswers(
                            quizAnswers.map((answer, i) =>
                              i === currentQuestion ? optionIndex : answer,
                            ),
                          )
                        }
                        className={cn(
                          'flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left font-bold transition',
                          selected
                            ? 'border-mint-400 bg-mint-500/15 text-ink-100 shadow-[0_0_20px_rgb(52_211_153/0.3)]'
                            : 'border-night-600 bg-night-900/60 text-ink-300 hover:border-brand-400/60 hover:text-ink-100',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'grid size-8 shrink-0 place-items-center rounded-xl text-sm font-black',
                            selected ? 'bg-mint-500 text-white' : 'bg-night-700 text-ink-300',
                          )}
                        >
                          {String.fromCharCode(65 + optionIndex)}
                        </span>
                        {option}
                        {selected ? (
                          <CheckCircle2 className="ml-auto size-5 shrink-0 text-mint-300" aria-hidden />
                        ) : null}
                      </button>
                    );
                  })}
                </fieldset>
              ) : null}

              <div className="flex items-center justify-center gap-1.5" aria-hidden>
                {questions.map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'size-2.5 rounded-full transition',
                      index === currentQuestion
                        ? 'scale-125 bg-brand-400'
                        : quizAnswers[index] != null
                          ? 'bg-mint-400'
                          : 'bg-night-600',
                    )}
                  />
                ))}
              </div>

              {completeMutation.isError ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-heart-500/40 bg-heart-500/10 px-4 py-3 text-sm font-semibold text-heart-400"
                >
                  {t('submitError')}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <Button
                  variant="ghost"
                  disabled={currentQuestion === 0}
                  onClick={() => setCurrentQuestion((value) => Math.max(0, value - 1))}
                >
                  <ChevronLeft aria-hidden /> {t('prevQuestion')}
                </Button>
                {currentQuestion < questions.length - 1 ? (
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={quizAnswers[currentQuestion] == null}
                    onClick={() =>
                      setCurrentQuestion((value) => Math.min(questions.length - 1, value + 1))
                    }
                  >
                    {t('nextQuestion')} <ChevronRight aria-hidden />
                  </Button>
                ) : (
                  <Button
                    variant="mint"
                    size="lg"
                    disabled={!quizComplete || completeMutation.isPending}
                    onClick={submit}
                  >
                    <Sparkles aria-hidden />{' '}
                    {completeMutation.isPending ? t('submitting') : t('submitQuiz')}
                  </Button>
                )}
              </div>
              {quizComplete && currentQuestion < questions.length - 1 ? (
                <Button
                  variant="mint"
                  size="lg"
                  className="justify-self-center"
                  disabled={completeMutation.isPending}
                  onClick={submit}
                >
                  <Sparkles aria-hidden />{' '}
                  {completeMutation.isPending ? t('submitting') : t('submitQuiz')}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          {/* Thanh điều khiển nghe/đọc */}
          <div className="sticky top-[4.25rem] z-10 flex flex-wrap items-center gap-2 rounded-3xl border border-night-600/70 bg-night-900/92 p-2.5 shadow-[0_14px_36px_rgb(0_0_0/0.45)] backdrop-blur-xl">
            {playingAll || speakingIndex != null ? (
              <Button variant="danger" size="sm" onClick={stopPlayback}>
                <Square aria-hidden /> {t('stopListening')}
              </Button>
            ) : (
              <Button variant="mint" size="sm" disabled={!ttsOk || totalBubbles === 0} onClick={playAll}>
                <Headphones aria-hidden /> {t('listenAll')}
              </Button>
            )}
            <div
              className="flex items-center gap-1 rounded-full border border-night-600 bg-night-950/60 p-1"
              role="group"
              aria-label={t('speedLabel')}
            >
              <button
                type="button"
                aria-pressed={slow}
                onClick={() => setSlow(true)}
                className={cn(
                  'flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition',
                  slow ? 'bg-brand-500/25 text-brand-300' : 'text-ink-400 hover:text-ink-100',
                )}
              >
                <Turtle className="size-3.5" aria-hidden /> {t('speedSlow')}
              </button>
              <button
                type="button"
                aria-pressed={!slow}
                onClick={() => setSlow(false)}
                className={cn(
                  'flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition',
                  !slow ? 'bg-brand-500/25 text-brand-300' : 'text-ink-400 hover:text-ink-100',
                )}
              >
                <Zap className="size-3.5" aria-hidden /> {t('speedNormal')}
              </button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={showTranslation}
              onClick={() => setShowTranslation((value) => !value)}
            >
              <Languages aria-hidden />{' '}
              {showTranslation ? t('hideTranslation') : t('showTranslation')}
            </Button>
            {allRevealed && totalBubbles > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  stopPlayback();
                  setRevealed(1);
                }}
              >
                <ListOrdered aria-hidden /> {t('readStepByStep')}
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={totalBubbles === 0}
                onClick={() => setRevealed(totalBubbles)}
              >
                <Eye aria-hidden /> {t('showAll')}
              </Button>
            )}
            <span className="ml-auto hidden items-center gap-2 text-xs font-extrabold text-ink-400 sm:flex">
              {speakingIndex != null ? (
                <span className="text-mint-300">{t('speaking')}</span>
              ) : (
                t('readingProgress', { current: shownCount, total: totalBubbles })
              )}
            </span>
          </div>

          <Progress
            value={totalBubbles ? (shownCount / totalBubbles) * 100 : 100}
            label={t('readingProgress', { current: shownCount, total: totalBubbles })}
          />

          {/* Bong bóng thoại theo vai */}
          {totalBubbles === 0 ? (
            <EmptyState message={t('emptyAll')} />
          ) : (
            <ol className="grid gap-4" aria-label={storyTitle(story, locale)}>
              {script.slice(0, shownCount).map((bubble, index) => {
                const narrator = isNarratorRole(bubble.role) || bubble.role.trim() === '';
                const roleInfo = layout.get(bubble.role.trim()) ?? { side: 'left' as const, tone: 0 };
                const tone = ROLE_TONES[roleInfo.tone] ?? ROLE_TONES[0];
                const speaking = speakingIndex === index;
                if (narrator) {
                  return (
                    <li
                      key={index}
                      ref={(node) => {
                        bubbleRefs.current[index] = node;
                      }}
                      className="ec-rise mx-auto w-full max-w-xl"
                    >
                      <div
                        className={cn(
                          'rounded-3xl border border-dashed border-night-600 bg-night-900/70 px-5 py-4 text-center transition',
                          speaking && 'ring-4 ring-star-400/50',
                        )}
                      >
                        <p className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-star-300">
                          {bubble.role.trim() || t('roleNarrator')}
                        </p>
                        <p className="mt-1 font-semibold italic leading-relaxed">{bubble.textEn}</p>
                        {showTranslation && bubble.textVi ? (
                          <p className="mt-1 text-sm italic text-ink-400">{bubble.textVi}</p>
                        ) : null}
                        <button
                          type="button"
                          disabled={!ttsOk}
                          aria-label={`${t('listenBubble')}: ${bubble.textEn}`}
                          onClick={() => playBubble(index)}
                          className="mt-2 inline-grid size-9 place-items-center rounded-full border border-star-400/40 bg-star-400/10 text-star-300 transition hover:bg-star-400/20 disabled:opacity-40"
                        >
                          <Volume2 className={cn('size-4', speaking && 'animate-pulse')} aria-hidden />
                        </button>
                      </div>
                    </li>
                  );
                }
                const right = roleInfo.side === 'right';
                return (
                  <li
                    key={index}
                    ref={(node) => {
                      bubbleRefs.current[index] = node;
                    }}
                    className={cn('ec-rise flex items-end gap-2.5', right && 'flex-row-reverse')}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-b text-lg font-black text-white shadow-[0_8px_20px_rgb(0_0_0/0.4)] ring-2 ring-night-950',
                        tone.avatar,
                      )}
                    >
                      {bubble.role.trim().charAt(0).toUpperCase()}
                    </span>
                    <div
                      className={cn(
                        'max-w-[82%] rounded-[1.6rem] border px-4 py-3 transition sm:max-w-[72%]',
                        right ? 'rounded-br-md' : 'rounded-bl-md',
                        tone.bubble,
                        speaking && cn('ring-4', tone.ring),
                      )}
                    >
                      <p
                        className={cn(
                          'flex items-center gap-2 text-xs font-black uppercase tracking-wide',
                          tone.name,
                          right && 'flex-row-reverse',
                        )}
                      >
                        {bubble.role}
                        {speaking ? <span className="normal-case">{t('speaking')}</span> : null}
                      </p>
                      <p className="mt-1 text-[1.05rem] font-bold leading-relaxed">{bubble.textEn}</p>
                      {showTranslation && bubble.textVi ? (
                        <p className="mt-1 border-t border-white/10 pt-1.5 text-sm leading-relaxed text-ink-300">
                          {bubble.textVi}
                        </p>
                      ) : null}
                      <div className={cn('mt-2 flex', right && 'justify-end')}>
                        <button
                          type="button"
                          disabled={!ttsOk}
                          aria-label={`${t('listenBubble')}: ${bubble.textEn}`}
                          onClick={() => playBubble(index)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-night-950/40 px-3 py-1.5 text-xs font-extrabold text-ink-100 transition hover:bg-night-950/70 disabled:opacity-40"
                        >
                          <Volume2 className={cn('size-3.5', speaking && 'animate-pulse')} aria-hidden />
                          {t('listenBubble')}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {!allRevealed ? (
            <div className="flex justify-center pb-2">
              <Button
                variant="primary"
                size="xl"
                className="min-w-56"
                onClick={() => {
                  const next = Math.min(totalBubbles, shownCount + 1);
                  setRevealed(next);
                  requestAnimationFrame(() =>
                    bubbleRefs.current[next - 1]?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    }),
                  );
                }}
              >
                {t('continueReading')} <ChevronRight aria-hidden />
              </Button>
            </div>
          ) : null}

          {/* Từ vựng */}
          {story.vocabulary.length > 0 ? (
            <section aria-label={t('vocabularyTitle')}>
              <SectionTitle icon={Languages} tone="mint">
                {t('vocabularyTitle')}
              </SectionTitle>
              <p className="-mt-1 mb-3 text-sm font-semibold text-ink-400">{t('vocabularyHint')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {story.vocabulary.map((item) => (
                  <button
                    key={item.word}
                    type="button"
                    disabled={!ttsOk}
                    aria-label={t('listenWord', { word: item.word })}
                    onClick={() => {
                      stopPlayback();
                      const token = playToken.current;
                      setSpeakingWord(item.word);
                      speakLine(item.word, {
                        pitch: 1,
                        rate: 0.9,
                        speedFactor: speedRef.current,
                        onEnd: () => {
                          if (playToken.current === token) setSpeakingWord(null);
                        },
                      });
                    }}
                    className="group rounded-[var(--radius-card)] border border-night-700/80 bg-gradient-to-b from-night-850/95 to-night-900/95 p-4 text-left shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5 hover:border-mint-400/50 disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-lg font-black tracking-tight">{item.word}</span>
                      {item.phonetic ? (
                        <span className="text-sm font-semibold text-brand-300">{item.phonetic}</span>
                      ) : null}
                      <Volume2
                        className={cn(
                          'ml-auto size-5 shrink-0 text-mint-300 transition group-hover:scale-110',
                          speakingWord === item.word && 'animate-pulse',
                        )}
                        aria-hidden
                      />
                    </span>
                    {item.meaningVi ? (
                      <span className="mt-1 block font-bold text-ink-300">{item.meaningVi}</span>
                    ) : null}
                    {item.exampleEn ? (
                      <span className="mt-1 block text-sm italic leading-relaxed text-ink-400">
                        “{item.exampleEn}”
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {/* CTA quiz / hoàn thành sau khi đọc hết */}
          {allRevealed ? (
            <Card className="overflow-hidden border-gem-400/40">
              <CardContent className="relative flex flex-col items-center gap-3 py-7 text-center">
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-gem-500/20 blur-3xl"
                />
                <Mascot mood="happy" variant="violet" className="ec-float relative size-24" />
                <p className="relative max-w-md font-semibold leading-relaxed text-ink-300">
                  {questions.length > 0 ? t('quizSubtitle') : t('mascotResult')}
                </p>
                <RewardChips story={story} />
                {completeMutation.isError ? (
                  <p role="alert" className="relative text-sm font-semibold text-heart-400">
                    {t('submitError')}
                  </p>
                ) : null}
                {questions.length > 0 ? (
                  <Button variant="mint" size="xl" className="relative min-w-64" onClick={startQuiz}>
                    <CircleHelp aria-hidden /> {t('startQuiz')}
                  </Button>
                ) : (
                  <Button
                    variant="mint"
                    size="xl"
                    className="relative min-w-64"
                    disabled={completeMutation.isPending}
                    onClick={submit}
                  >
                    <Sparkles aria-hidden />{' '}
                    {completeMutation.isPending ? t('submitting') : t('finishStory')}
                  </Button>
                )}
                <span className="relative inline-flex items-center gap-1.5 text-xs font-bold text-ink-400">
                  <EyeOff className="size-3.5" aria-hidden />
                  {t('readingProgress', { current: shownCount, total: totalBubbles })}
                </span>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
