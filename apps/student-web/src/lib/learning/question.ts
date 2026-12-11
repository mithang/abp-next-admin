import {
  idOf,
  list,
  localStr,
  str,
  type ApiRecord,
} from '@/lib/api/types';

/**
 * Logic thuần của lesson player (loại câu hỏi, schema đáp án, kiểm tra hoàn
 * thành) — tách khỏi component để test không cần next-intl/navigation.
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

export function questionKind(question: ApiRecord): QuestionKind {
  const raw = question['type'] ?? question['questionType'] ?? question['kind'];
  if (typeof raw === 'number') {
    return (
      (
        {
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
        } as Record<number, QuestionKind>
      )[raw] ?? 'choice'
    );
  }
  const type = String(raw ?? '').toLowerCase();
  if (type.includes('match')) return 'match';
  if (type.includes('sentence') || type.includes('order') || type.includes('build')) return 'sentence';
  if (type.includes('listen')) return 'listening';
  if (type.includes('story')) return 'story';
  if (type.includes('dialogue') || type.includes('dialog')) return 'dialogue';
  if (type.includes('reading')) return 'reading';
  if (type.includes('grammar')) return 'grammar';
  if (type.includes('situation')) return 'situation';
  if (type.includes('meaning')) return 'meaning';
  if (type.includes('vocab')) return 'vocab';
  return 'choice';
}

export interface AnswerSelection {
  selectedOptionId?: string;
  textAnswer?: string;
  orderedWords?: string[];
  sequenceIds?: string[];
  pairs?: [string, string][];
}

/** Payload cũ (giữ tương thích test/helper) — runner mới dùng buildUserAnswerJson. */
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
    userAnswerJson: buildUserAnswerJson(selection),
  };
}

/** Chuỗi JSON đáp án đúng schema chấm điểm của backend. */
export function buildUserAnswerJson(selection: AnswerSelection): string {
  if (selection.pairs && selection.pairs.length > 0) {
    return JSON.stringify({ pairs: selection.pairs });
  }
  if (selection.sequenceIds && selection.sequenceIds.length > 0) {
    return JSON.stringify({ sequence: selection.sequenceIds });
  }
  if (selection.selectedOptionId) {
    return JSON.stringify({ optionIds: [selection.selectedOptionId] });
  }
  return JSON.stringify({ text: (selection.textAnswer ?? '').trim() });
}

export interface RunnerAnswer {
  questionId: string;
  userAnswerJson: string;
  timeSpentSeconds: number;
  /** Text hiển thị ở màn review. */
  display: string;
  selectedOptionId?: string;
}

export interface RunnerResult {
  total: number;
  correct: number;
  lastFeedback?: ApiRecord;
}

export function questionOptions(question: ApiRecord): ApiRecord[] {
  return list(question, 'options', 'choices', 'answers', 'optionList');
}

export function optionLabel(option: ApiRecord, locale: string): string {
  return (
    localStr(option, locale, 'text') ??
    str(option, 'label', 'word', 'content', 'name', 'value') ??
    idOf(option)
  );
}

export function questionPrompt(question: ApiRecord, locale: string): string {
  return (
    localStr(question, locale, 'prompt') ??
    str(question, 'questionText', 'question', 'text', 'content', 'title') ??
    '—'
  );
}


export function selectionComplete(question: ApiRecord, selection: AnswerSelection): boolean {
  const kind = questionKind(question);
  const options = questionOptions(question);
  if (kind === 'match' && options.length > 0) {
    const leftCount = options.filter(
      (option) => idOf(option).startsWith('l') || (str(option, 'textEn') && !str(option, 'textVi')),
    ).length;
    return (selection.pairs?.length ?? 0) >= Math.max(1, leftCount);
  }
  if (kind === 'sentence' && options.length > 0) {
    return (selection.sequenceIds?.length ?? 0) === options.length;
  }
  if (options.length > 0) return Boolean(selection.selectedOptionId);
  return (selection.textAnswer ?? '').trim() !== '';
}

export function selectionDisplay(
  question: ApiRecord,
  selection: AnswerSelection,
  locale: string,
): string {
  const options = questionOptions(question);
  const labelOf = (id: string) => {
    const option = options.find((item) => idOf(item) === id);
    return option ? optionLabel(option, locale) : id;
  };
  if (selection.pairs?.length) {
    return selection.pairs.map(([l, r]) => `${labelOf(l)} → ${labelOf(r)}`).join(' · ');
  }
  if (selection.sequenceIds?.length) {
    return selection.sequenceIds
      .map((id) => {
        const option = options.find((item) => idOf(item) === id);
        return option ? optionLabel(option, 'en') : id;
      })
      .join(' ');
  }
  if (selection.selectedOptionId) return labelOf(selection.selectedOptionId);
  return (selection.textAnswer ?? '').trim();
}

