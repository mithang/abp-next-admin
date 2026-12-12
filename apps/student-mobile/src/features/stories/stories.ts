import { asArray, asRecord, pickBool, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * Truyện tương tác ngắn (B12): đọc bong bóng thoại theo vai + TTS theo
 * pitch/rate của từng vai, từ vựng chạm nghe, quiz hiểu bài cuối truyện.
 * Contract backend (camelCase, prefix api/english-center):
 * - GET stories?stage=&skipCount=&maxResultCount= -> { totalCount, items }
 * - GET stories/daily | stories/{id} -> detail + script/vocabulary/questions
 * - POST stories/{id}/complete { answers: number[] } -> kết quả + thưởng
 * Parse phòng thủ như các DTO khác: field thiếu -> null/rỗng thay vì 0
 * gây hiểu nhầm, truyện chưa publish không hiện cho học viên.
 */

export const STORY_STAGES = [1, 2, 3, 4] as const;
export type StoryStage = (typeof STORY_STAGES)[number];

export interface StorySummary {
  id: string;
  titleVi: string;
  titleEn: string;
  /** 1 Nhập môn, 2 Sơ cấp, 3 Nâng cao, 4 Cao cấp; null khi backend lạ/thiếu. */
  stage: StoryStage | null;
  level: string;
  summaryVi: string;
  summaryEn: string;
  /** Tên icon nội bộ (vd 'book') hoặc glyph/emoji bìa do backend seed. */
  coverIcon: string;
  estimatedMinutes: number | null;
  xpReward: number;
  spiritStoneReward: number;
  isPublished: boolean;
  isDailyToday: boolean;
  sortOrder: number;
  bubbleCount: number | null;
  questionCount: number | null;
  myBestScore: number | null;
  myCompleted: boolean;
  completionCount: number | null;
}

export interface StoryBubble {
  role: string;
  textEn: string;
  textVi: string;
  ttsText: string;
  /** Đã kẹp về khoảng speechSynthesis an toàn (pitch 0.5–2, rate 0.5–1.5). */
  voicePitch: number;
  voiceRate: number;
}

export interface StoryVocabulary {
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
}

export interface StoryQuestion {
  questionVi: string;
  questionEn: string;
  options: string[];
}

export interface StoryDetail extends StorySummary {
  script: StoryBubble[];
  vocabulary: StoryVocabulary[];
  questions: StoryQuestion[];
}

export interface StoryCompleteResult {
  score: number | null;
  totalQuestions: number;
  correctCount: number;
  xpAwarded: number;
  spiritStoneAwarded: number;
  alreadyCompleted: boolean;
  bestScore: number | null;
  passed: boolean;
}

/** Số có thể null/thiếu từ backend -> null thay vì 0 gây hiểu nhầm. */
function pickNumOrNull(rec: AnyRecord, keys: string[]): number | null {
  const value = pickNum(rec, keys, Number.NaN);
  return Number.isFinite(value) ? value : null;
}

export function normalizeStage(value: number | null): StoryStage | null {
  return value !== null && (STORY_STAGES as readonly number[]).includes(value)
    ? (value as StoryStage)
    : null;
}

/**
 * Kẹp pitch/rate TTS về khoảng an toàn của speechSynthesis; giá trị
 * thiếu/không hợp lệ -> mặc định pitch 1, rate 0.92 (đọc chậm cho học viên).
 */
export function clampVoice(pitch: number | null, rate: number | null): { pitch: number; rate: number } {
  const clamp = (v: number | null, fallback: number, min: number, max: number) =>
    v === null || !Number.isFinite(v) || v <= 0 ? fallback : Math.min(max, Math.max(min, v));
  return { pitch: clamp(pitch, 1, 0.5, 2), rate: clamp(rate, 0.92, 0.5, 1.5) };
}

export function parseStorySummary(rec: AnyRecord): StorySummary | null {
  const id = pickStr(rec, ['id', 'Id']);
  const titleVi = pickStr(rec, ['titleVi', 'title']);
  const titleEn = pickStr(rec, ['titleEn']);
  if (!id || (!titleVi && !titleEn)) return null;
  return {
    id,
    titleVi,
    titleEn,
    stage: normalizeStage(pickNumOrNull(rec, ['stage'])),
    level: pickStr(rec, ['level', 'cefrLevel']),
    summaryVi: pickStr(rec, ['summaryVi', 'summary', 'descriptionVi']),
    summaryEn: pickStr(rec, ['summaryEn', 'descriptionEn']),
    coverIcon: pickStr(rec, ['coverIcon', 'cover', 'icon']),
    estimatedMinutes: pickNumOrNull(rec, ['estimatedMinutes', 'minutes']),
    xpReward: pickNum(rec, ['xpReward', 'rewardXp']),
    spiritStoneReward: pickNum(rec, ['spiritStoneReward', 'rewardSpiritStones']),
    // Thiếu field coi như đã publish (backend chỉ trả truyện học viên đọc được);
    // chỉ ẩn khi backend nói rõ isPublished=false.
    isPublished: pickBool(rec, ['isPublished', 'published'], true),
    isDailyToday: pickBool(rec, ['isDailyToday', 'isDaily', 'dailyToday']),
    sortOrder: pickNum(rec, ['sortOrder']),
    bubbleCount: pickNumOrNull(rec, ['bubbleCount']),
    questionCount: pickNumOrNull(rec, ['questionCount']),
    myBestScore: pickNumOrNull(rec, ['myBestScore', 'bestScore']),
    myCompleted: pickBool(rec, ['myCompleted', 'completed', 'isCompleted']),
    completionCount: pickNumOrNull(rec, ['completionCount', 'completions']),
  };
}

/** Danh sách thư viện: bỏ bản ghi rỗng/chưa publish, truyện hôm nay lên đầu rồi theo sortOrder. */
export function parseStoryList(data: unknown): { totalCount: number; items: StorySummary[] } {
  const rec = asRecord(data);
  const items = asArray(data, 'items', 'stories')
    .map(parseStorySummary)
    .filter((s): s is StorySummary => s !== null && s.isPublished)
    .sort((a, b) => {
      const daily = Number(b.isDailyToday) - Number(a.isDailyToday);
      if (daily !== 0) return daily;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (a.titleVi || a.titleEn).localeCompare(b.titleVi || b.titleEn, 'vi');
    });
  const totalCount = pickNumOrNull(rec, ['totalCount', 'total']);
  return { totalCount: totalCount ?? items.length, items };
}

function parseBubble(rec: AnyRecord): StoryBubble | null {
  const textEn = pickStr(rec, ['textEn', 'text', 'contentEn']);
  const textVi = pickStr(rec, ['textVi', 'translationVi', 'contentVi']);
  if (!textEn && !textVi) return null;
  const voice = clampVoice(
    pickNumOrNull(rec, ['voicePitch', 'pitch']),
    pickNumOrNull(rec, ['voiceRate', 'rate']),
  );
  return {
    role: pickStr(rec, ['role', 'speaker', 'character']),
    textEn,
    textVi,
    ttsText: pickStr(rec, ['ttsText']) || textEn,
    voicePitch: voice.pitch,
    voiceRate: voice.rate,
  };
}

function parseVocabulary(rec: AnyRecord): StoryVocabulary | null {
  const word = pickStr(rec, ['word', 'term']);
  if (!word) return null;
  return {
    word,
    phonetic: pickStr(rec, ['phonetic', 'ipa', 'pronunciation']),
    meaningVi: pickStr(rec, ['meaningVi', 'meaning', 'translationVi']),
    exampleEn: pickStr(rec, ['exampleEn', 'example']),
  };
}

function parseQuestion(rec: AnyRecord): StoryQuestion | null {
  const questionVi = pickStr(rec, ['questionVi', 'question', 'promptVi']);
  const questionEn = pickStr(rec, ['questionEn', 'promptEn']);
  const rawOptions = Array.isArray(rec.options) ? rec.options : [];
  const options = rawOptions
    .map((o) =>
      typeof o === 'string' ? o.trim() : pickStr(asRecord(o), ['text', 'label', 'content']),
    )
    .filter(Boolean);
  if ((!questionVi && !questionEn) || options.length < 2) return null;
  return { questionVi, questionEn, options };
}

export function parseStoryDetail(data: unknown): StoryDetail | null {
  const rec = asRecord(data);
  const summary = parseStorySummary(rec);
  if (!summary) return null;
  const script = asArray(rec, 'script', 'bubbles', 'dialogue')
    .map(parseBubble)
    .filter((b): b is StoryBubble => b !== null);
  const vocabulary = asArray(rec, 'vocabulary', 'words')
    .map(parseVocabulary)
    .filter((v): v is StoryVocabulary => v !== null);
  const questions = asArray(rec, 'questions')
    .map(parseQuestion)
    .filter((q): q is StoryQuestion => q !== null);
  return {
    ...summary,
    bubbleCount: summary.bubbleCount ?? script.length,
    questionCount: summary.questionCount ?? questions.length,
    script,
    vocabulary,
    questions,
  };
}

export function parseCompleteResult(data: unknown): StoryCompleteResult {
  const rec = asRecord(data);
  const totalQuestions = Math.max(0, pickNum(rec, ['totalQuestions', 'total']));
  const correctCount = Math.min(
    totalQuestions || Number.MAX_SAFE_INTEGER,
    Math.max(0, pickNum(rec, ['correctCount', 'correct'])),
  );
  return {
    score: pickNumOrNull(rec, ['score']),
    totalQuestions,
    correctCount,
    xpAwarded: pickNum(rec, ['xpAwarded', 'xp']),
    spiritStoneAwarded: pickNum(rec, ['spiritStoneAwarded', 'spiritStones']),
    alreadyCompleted: pickBool(rec, ['alreadyCompleted']),
    bestScore: pickNumOrNull(rec, ['bestScore', 'myBestScore']),
    passed: pickBool(rec, ['passed', 'isPassed']),
  };
}

/** Tiêu đề/tóm tắt/câu hỏi theo ngôn ngữ UI, thiếu bản dịch thì lấy bản còn lại. */
export function localizedStoryTitle(story: Pick<StorySummary, 'titleVi' | 'titleEn'>, language: string): string {
  return language.startsWith('en') ? story.titleEn || story.titleVi : story.titleVi || story.titleEn;
}

export function localizedStorySummary(
  story: Pick<StorySummary, 'summaryVi' | 'summaryEn'>,
  language: string,
): string {
  return language.startsWith('en')
    ? story.summaryEn || story.summaryVi
    : story.summaryVi || story.summaryEn;
}

export function localizedQuestion(question: StoryQuestion, language: string): string {
  return language.startsWith('en')
    ? question.questionEn || question.questionVi
    : question.questionVi || question.questionEn;
}

export type BubbleSide = 'left' | 'right' | 'center';

const NARRATOR_ROLES = new Set(['narrator', 'người kể', 'nguoi ke', 'kể chuyện', 'ke chuyen', 'story']);

/** Vai kể chuyện hiển thị bong bóng giữa; các vai còn lại chia 2 phía theo thứ tự xuất hiện. */
export function isNarratorRole(role: string): boolean {
  return NARRATOR_ROLES.has(role.trim().toLowerCase());
}

export function assignBubbleSides(script: Pick<StoryBubble, 'role'>[]): BubbleSide[] {
  const sideByRole = new Map<string, BubbleSide>();
  return script.map((bubble) => {
    const role = bubble.role.trim().toLowerCase();
    if (!role || isNarratorRole(role)) return 'center';
    const existing = sideByRole.get(role);
    if (existing) return existing;
    const side: BubbleSide = sideByRole.size % 2 === 0 ? 'left' : 'right';
    sideByRole.set(role, side);
    return side;
  });
}

/** Chỉ số màu theo vai (0,1,2...) để avatar/bong bóng mỗi nhân vật một màu ổn định. */
export function roleColorIndexes(script: Pick<StoryBubble, 'role'>[]): number[] {
  const indexByRole = new Map<string, number>();
  return script.map((bubble) => {
    const role = bubble.role.trim().toLowerCase();
    if (!role || isNarratorRole(role)) return -1;
    const existing = indexByRole.get(role);
    if (existing !== undefined) return existing;
    const index = indexByRole.size;
    indexByRole.set(role, index);
    return index;
  });
}

/** Số bong bóng hiện tiếp theo khi bấm Tiếp tục (không vượt tổng). */
export function nextRevealCount(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(total, Math.max(1, current) + 1);
}

/** Tiến độ đọc 0–100 theo số bong bóng đã hiện. */
export function readingProgress(revealed: number, total: number): number {
  if (total <= 0) return 100;
  return Math.round((Math.min(Math.max(revealed, 0), total) / total) * 100);
}

/** Đáp án quiz: mảng chỉ số option, -1 = chưa chọn. */
export function emptyAnswers(questionCount: number): number[] {
  return Array.from({ length: Math.max(0, questionCount) }, () => -1);
}

export function setAnswer(answers: number[], questionIndex: number, optionIndex: number): number[] {
  if (questionIndex < 0 || questionIndex >= answers.length) return answers;
  const next = [...answers];
  next[questionIndex] = optionIndex;
  return next;
}

export function answeredCount(answers: number[]): number {
  return answers.filter((a) => a >= 0).length;
}

export function allAnswered(answers: number[], questions: StoryQuestion[]): boolean {
  return (
    answers.length >= questions.length &&
    questions.every((q, i) => answers[i] >= 0 && answers[i] < q.options.length)
  );
}

/** Phần trăm đúng suy từ correct/total (score thô của backend không rõ thang). */
export function correctPercent(correctCount: number, totalQuestions: number): number | null {
  if (totalQuestions <= 0) return null;
  return Math.round((Math.min(Math.max(correctCount, 0), totalQuestions) / totalQuestions) * 100);
}

/** Sao kết quả theo phần trăm đúng; chưa đạt vẫn 1 sao khích lệ khi backend cho passed. */
export function starsForResult(result: Pick<StoryCompleteResult, 'correctCount' | 'totalQuestions' | 'passed'>): number {
  const percent = correctPercent(result.correctCount, result.totalQuestions);
  if (percent === null) return result.passed ? 3 : 0;
  if (percent >= 90) return 3;
  if (percent >= 70) return 2;
  if (percent >= 50 || result.passed) return 1;
  return 0;
}

/** Điểm hiển thị gọn: 90 -> "90", 8.50 -> "8.5", thiếu -> "". */
export function formatStoryScore(score: number | null): string {
  if (score === null || !Number.isFinite(score)) return '';
  return Number.isInteger(score) ? String(score) : String(Math.round(score * 10) / 10);
}

/**
 * coverIcon backend có thể là tên icon nội bộ hoặc glyph/emoji.
 * Trả tên icon nếu thuộc bộ icon đã biết, ngược lại trả glyph để UI vẽ chữ bìa.
 */
const KNOWN_COVER_ICONS = new Set([
  'book', 'rocket', 'star', 'heart', 'flame', 'gem', 'trophy', 'crown', 'paw',
  'apple', 'sun', 'moon', 'sparkles', 'headphones', 'message', 'graduation',
  'map', 'flag', 'gift', 'medal', 'target', 'bolt', 'users', 'calendar',
]);

export function coverKind(coverIcon: string): { type: 'icon'; name: string } | { type: 'glyph'; glyph: string } {
  const value = coverIcon.trim();
  if (KNOWN_COVER_ICONS.has(value)) return { type: 'icon', name: value };
  // Glyph dài bất thường (vd URL/tên lạ) -> fallback icon sách thay vì vỡ layout.
  if (value && [...value].length <= 4) return { type: 'glyph', glyph: value };
  return { type: 'icon', name: 'book' };
}
