import {
  asArray,
  asRecord,
  idOf,
  pickStr,
  type AnyRecord,
} from '../../lib/normalize';

/**
 * Mô hình câu hỏi thật của backend English Center:
 * PlayQuestionDto { id, type (enum số), promptVi, promptEn, passage, audioText,
 * audioUrl, options[{id,textVi,textEn,audioText}], storyScript[{role,textEn,textVi,ttsText}],
 * skillTag, difficulty }.
 * Đáp án gửi dạng UserAnswerJson: {optionIds} | {pairs} | {sequence} | {text}.
 */
export type QuestionKind =
  | 'match'
  | 'vocab'
  | 'meaning'
  | 'dialogue'
  | 'reading'
  | 'grammar'
  | 'sentence'
  | 'listening'
  | 'situation'
  | 'story'
  | 'choice';

const TYPE_BY_NUMBER: Record<number, QuestionKind> = {
  1: 'match',
  2: 'vocab',
  3: 'meaning',
  4: 'dialogue',
  5: 'reading',
  6: 'grammar',
  7: 'sentence',
  8: 'listening',
  9: 'situation',
  10: 'story',
};

const TYPE_BY_NAME: Record<string, QuestionKind> = {
  wordmeaningmatch: 'match',
  vocabularymeaningmatch: 'match',
  vocabularychoice: 'vocab',
  meaningchoice: 'meaning',
  dialoguecompletion: 'dialogue',
  readingcomprehension: 'reading',
  grammartense: 'grammar',
  sentencebuilder: 'sentence',
  sentencebuilding: 'sentence',
  listeningcomprehension: 'listening',
  situationresponse: 'situation',
  interactivestory: 'story',
};

export function questionKind(q: AnyRecord): QuestionKind {
  const raw = q.type ?? q.questionType;
  if (typeof raw === 'number') return TYPE_BY_NUMBER[raw] ?? 'choice';
  if (typeof raw === 'string') {
    const n = Number(raw);
    if (!Number.isNaN(n) && raw.trim() !== '') return TYPE_BY_NUMBER[n] ?? 'choice';
    return TYPE_BY_NAME[raw.toLowerCase().replace(/[^a-z]/g, '')] ?? 'choice';
  }
  return 'choice';
}

export interface QuizOption {
  id: string;
  label: string;
  labelVi: string;
  labelEn: string;
  audioText: string;
}

/** Options theo ngôn ngữ hiển thị; giữ tương thích dạng string/object cũ. */
export function parseOptions(question: AnyRecord, language = 'vi'): QuizOption[] {
  const raw =
    question.options ?? question.answers ?? question.choices ?? question.optionTexts;
  if (!Array.isArray(raw)) return [];
  const en = language.startsWith('en');
  return raw.map((item, i) => {
    if (typeof item === 'string') {
      return { id: item, label: item, labelVi: item, labelEn: item, audioText: '' };
    }
    const rec = asRecord(item);
    const labelVi = pickStr(rec, ['textVi', 'text', 'label', 'content', 'name', 'value']);
    const labelEn = pickStr(rec, ['textEn', 'text', 'label', 'content', 'name', 'value']);
    const label = (en ? labelEn || labelVi : labelVi || labelEn) || String(i + 1);
    return {
      id: idOf(rec) || label,
      label,
      labelVi: labelVi || label,
      labelEn: labelEn || label,
      audioText: pickStr(rec, ['audioText']),
    };
  });
}

export function questionText(q: AnyRecord, language = 'vi'): string {
  const en = language.startsWith('en');
  return en
    ? pickStr(q, ['promptEn', 'promptVi', 'questionText', 'text', 'prompt', 'content', 'title', 'word', 'sentence'])
    : pickStr(q, ['promptVi', 'promptEn', 'questionText', 'text', 'prompt', 'content', 'title', 'word', 'sentence']);
}

export interface StoryBubble {
  role: string;
  textEn: string;
  textVi: string;
  ttsText: string;
}

export function storyBubbles(q: AnyRecord): StoryBubble[] {
  return asArray(q, 'storyScript', 'story', 'bubbles').map((b) => ({
    role: pickStr(b, ['role', 'speaker', 'name']),
    textEn: pickStr(b, ['textEn', 'text', 'content']),
    textVi: pickStr(b, ['textVi', 'translation']),
    ttsText: pickStr(b, ['ttsText', 'textEn', 'text']),
  }));
}

/** Tách cột ghép nghĩa theo tiền tố id l/r; không tách được thì trả null. */
export function matchColumns(
  options: QuizOption[],
): { left: QuizOption[]; right: QuizOption[] } | null {
  const left = options.filter((o) => /^(l|left)/i.test(o.id));
  const right = options.filter((o) => /^(r|right)/i.test(o.id));
  if (left.length >= 2 && right.length >= 2 && left.length + right.length === options.length) {
    return { left, right };
  }
  return null;
}

/** Trộn ổn định theo seed (id câu hỏi) để cột phải không lộ thứ tự đáp án. */
export function seededShuffle<T>(items: T[], seedText: string): T[] {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export type AnswerPayload =
  | { optionIds: string[] }
  | { pairs: [string, string][] }
  | { sequence: string[] }
  | { text: string };

export function buildAnswerJson(payload: AnswerPayload): string {
  return JSON.stringify(payload);
}

/** Nhãn hiển thị của một đáp án (của mình hoặc đáp án đúng) trong màn xem lại. */
export function answerLabels(
  question: AnyRecord,
  answerJson: string | undefined,
  language = 'vi',
): string {
  if (!answerJson) return '';
  let parsed: AnyRecord;
  try {
    parsed = asRecord(JSON.parse(answerJson));
  } catch {
    return answerJson;
  }
  const options = parseOptions(question, language);
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? id;
  if (Array.isArray(parsed.optionIds)) {
    return (parsed.optionIds as string[]).map(labelOf).join(', ');
  }
  if (Array.isArray(parsed.sequence)) {
    return (parsed.sequence as string[]).map(labelOf).join(' ');
  }
  if (Array.isArray(parsed.pairs)) {
    return (parsed.pairs as [string, string][])
      .map(([l, r]) => `${labelOf(l)} = ${labelOf(r)}`)
      .join(' · ');
  }
  if (typeof parsed.text === 'string') return parsed.text;
  return '';
}

export interface CollectedAnswer {
  questionId: string;
  userAnswerJson: string;
  timeSpentSeconds: number;
}
