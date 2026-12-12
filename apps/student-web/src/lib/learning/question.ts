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
    // Câu "match" seed demo dạng chọn 1 đáp án (options a/b/c, không có cột
    // trái l*) thì tính như câu chọn đáp án, tránh khóa nút Kiểm tra.
    if (leftCount === 0) return Boolean(selection.selectedOptionId);
    return (selection.pairs?.length ?? 0) >= leftCount;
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


/* ---------- B6: feedback từng câu từ backend (check-answer) ---------- */

/**
 * Response POST learning/attempts/{attemptId}/check-answer (contract chốt).
 * Đáp án lần check đầu bị server khóa; check lại trả alreadyChecked=true.
 * Tim/sao/sổ sai chỉ tính ở submit cuối — client không tự suy luận đúng/sai.
 */
export interface CheckAnswerFeedback {
  attemptId?: string;
  questionId?: string;
  isCorrect: boolean;
  correctAnswerJson?: string;
  explanationVi?: string;
  explanationEn?: string;
  alreadyChecked: boolean;
  checkedCount?: number;
  totalQuestions?: number;
  correctCount?: number;
}

/** Parse response check-answer; thiếu isCorrect → null (coi như lỗi, không khóa đáp án). */
export function parseCheckAnswerFeedback(payload: unknown): CheckAnswerFeedback | null {
  const record = asRecord(payload);
  const isCorrect = bool(record, 'isCorrect', 'correct', 'isRight');
  if (isCorrect === undefined) return null;
  return {
    attemptId: str(record, 'attemptId'),
    questionId: str(record, 'questionId'),
    isCorrect,
    correctAnswerJson: str(record, 'correctAnswerJson', 'correctAnswer'),
    explanationVi: str(record, 'explanationVi'),
    explanationEn: str(record, 'explanationEn'),
    alreadyChecked: bool(record, 'alreadyChecked') ?? false,
    checkedCount: num(record, 'checkedCount'),
    totalQuestions: num(record, 'totalQuestions'),
    correctCount: num(record, 'correctCount'),
  };
}

/** Giải thích theo ngôn ngữ UI (vi mặc định), fallback ngôn ngữ còn lại. */
export function checkExplanation(
  feedback: Pick<CheckAnswerFeedback, 'explanationVi' | 'explanationEn'>,
  locale: string,
): string | undefined {
  return locale === 'en'
    ? (feedback.explanationEn ?? feedback.explanationVi)
    : (feedback.explanationVi ?? feedback.explanationEn);
}

/**
 * Render đáp án đúng từ correctAnswerJson theo loại câu:
 * optionIds → text lựa chọn, sequence → chuỗi từ, pairs → cặp, text → nguyên văn.
 * Dùng chung cho feedback từng câu và review ở màn kết quả.
 */
export function correctAnswerDisplayFromJson(
  question: ApiRecord,
  correctAnswerJson: string | undefined,
  locale: string,
): string | undefined {
  if (!correctAnswerJson) return undefined;
  try {
    const parsed = asRecord(JSON.parse(correctAnswerJson) as unknown);
    const options = questionOptions(question);
    const labelOf = (id: unknown) => {
      const option = options.find((item) => idOf(item) === String(id));
      return option ? optionLabel(option, locale) : String(id);
    };
    if (Array.isArray(parsed['optionIds'])) {
      return (parsed['optionIds'] as unknown[]).map(labelOf).join(', ');
    }
    if (Array.isArray(parsed['sequence'])) {
      return (parsed['sequence'] as unknown[])
        .map((id) => {
          const option = options.find((item) => idOf(item) === String(id));
          return option ? optionLabel(option, 'en') : String(id);
        })
        .join(' ');
    }
    if (Array.isArray(parsed['pairs'])) {
      return (parsed['pairs'] as unknown[][])
        .map((pair) => `${labelOf(pair[0])} → ${labelOf(pair[1])}`)
        .join(' · ');
    }
    if (typeof parsed['text'] === 'string') return parsed['text'];
  } catch {
    return correctAnswerJson;
  }
  return undefined;
}
