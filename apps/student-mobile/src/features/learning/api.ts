import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';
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
