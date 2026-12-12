import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import { asRecord, pickBool, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';
import type { CollectedAnswer } from './answers';

export const GAME_TYPES = [
  'daily-listening',
  'sentence-builder',
  'word-match',
  'vocab-challenge',
  'grammar-battle',
] as const;
export type GameType = (typeof GAME_TYPES)[number];

/** GET learning/path → LearningPathStageDto[] (học đoạn → unit → chương). */
export const getLearningPath = () => apiRequest<unknown>(ecPath('learning/path'));

/** POST learning/chapters/{id}/start → StartAttemptResultDto {attemptId, questions, hearts}. */
export const startChapter = (chapterId: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('learning/chapters'), chapterId, 'start'), {
    method: 'POST',
    body: {},
  });

/**
 * POST learning/attempts — nộp toàn bộ đáp án một lần theo contract thật:
 * { attemptId, answers: [{ questionId, userAnswerJson, timeSpentSeconds }] }
 * → SubmitAttemptResultDto { starsEarned, spiritStonesEarned, heartsLost,
 *   heartsRemaining, scorePercent, results[{isCorrect, correctAnswerJson, explanationVi/En}] }.
 */
/** Feedback từng câu do backend chấm (B6): đáp án lần check đầu bị khóa ở server. */
export interface CheckAnswerFeedback {
  attemptId: string;
  questionId: string;
  isCorrect: boolean;
  correctAnswerJson: string;
  explanationVi: string;
  explanationEn: string;
  alreadyChecked: boolean;
  checkedCount: number;
  totalQuestions: number;
  correctCount: number;
}

/**
 * Parse response check-answer một cách phòng thủ. Thiếu `isCorrect` (boolean)
 * thì trả null để UI báo lỗi/thử lại — client không tự suy luận đúng/sai.
 */
export function parseCheckAnswerFeedback(raw: unknown): CheckAnswerFeedback | null {
  const rec = asRecord(raw);
  if (typeof rec.isCorrect !== 'boolean') return null;
  const correctRaw = rec.correctAnswerJson;
  return {
    attemptId: pickStr(rec, ['attemptId']),
    questionId: pickStr(rec, ['questionId']),
    isCorrect: rec.isCorrect,
    correctAnswerJson:
      typeof correctRaw === 'string'
        ? correctRaw
        : correctRaw && typeof correctRaw === 'object'
          ? JSON.stringify(correctRaw)
          : '',
    explanationVi: pickStr(rec, ['explanationVi', 'explanation']),
    explanationEn: pickStr(rec, ['explanationEn', 'explanation']),
    alreadyChecked: pickBool(rec, ['alreadyChecked']),
    checkedCount: pickNum(rec, ['checkedCount']),
    totalQuestions: pickNum(rec, ['totalQuestions']),
    correctCount: pickNum(rec, ['correctCount']),
  };
}

/** Giải thích theo ngôn ngữ UI (vi mặc định), fallback ngôn ngữ còn lại. */
export function feedbackExplanation(feedback: CheckAnswerFeedback, language = 'vi'): string {
  return language.startsWith('en')
    ? feedback.explanationEn || feedback.explanationVi
    : feedback.explanationVi || feedback.explanationEn;
}

/**
 * POST learning/attempts/{attemptId}/check-answer — kiểm tra từng câu:
 * { questionId, userAnswerJson, timeSpentSeconds } → CheckAnswerFeedback.
 * Check lại câu đã khóa trả alreadyChecked=true; tim/sao/sổ sai chỉ tính ở submit.
 */
export const checkAnswer = async (
  attemptId: string,
  answer: CollectedAnswer,
): Promise<CheckAnswerFeedback> => {
  const raw = await apiRequest<unknown>(
    apiPath(ecPath('learning/attempts'), attemptId, 'check-answer'),
    { method: 'POST', body: answer },
  );
  const feedback = parseCheckAnswerFeedback(raw);
  if (!feedback) throw new Error('check-answer: missing isCorrect');
  return feedback;
};

export const submitAttempt = (attemptId: string, answers: CollectedAnswer[]) =>
  apiRequest<AnyRecord>(ecPath('learning/attempts'), {
    method: 'POST',
    body: { attemptId, answers },
  });

/** POST games/{game}/start → StartAttemptResultDto. */
export const startGame = (type: GameType) =>
  apiRequest<AnyRecord>(apiPath(ecPath('games'), type, 'start'), {
    method: 'POST',
    body: {},
  });

export const getWrongAnswers = (onlyDue = false) =>
  apiRequest<unknown>(ecPath('wrong-answers'), {
    params: { maxResultCount: 50, onlyDue: onlyDue || undefined },
  });

/** POST wrong-answers/practice {count} → StartAttemptResultDto. */
export const practiceWrongAnswers = (count = 10) =>
  apiRequest<AnyRecord>(ecPath('wrong-answers/practice'), {
    method: 'POST',
    body: { count },
  });

/** GET learning/weakness → WeaknessAnalysisDto (điểm yếu + gợi ý + câu sai đến hạn). */
export const getWeakness = () => apiRequest<AnyRecord>(ecPath('learning/weakness'));

export const getSrsQueue = () => apiRequest<unknown>(ecPath('srs/queue'));

/** POST srs/review {cardId, rating} (FSRS rating 1-4). */
export const reviewSrs = (cardId: string, rating: number) =>
  apiRequest<AnyRecord>(ecPath('srs/review'), {
    method: 'POST',
    body: { cardId, rating },
  });

export const getVocabulary = () =>
  apiRequest<unknown>(ecPath('vocabulary'), { params: { maxResultCount: 50 } });
