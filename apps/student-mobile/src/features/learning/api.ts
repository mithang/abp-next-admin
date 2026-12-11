import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const GAME_TYPES = [
  'daily-listening',
  'sentence-builder',
  'word-match',
  'vocab-challenge',
  'grammar-battle',
] as const;
export type GameType = (typeof GAME_TYPES)[number];

export const getLearningPath = () => apiRequest<unknown>(ecPath('learning/path'));
export const startChapter = (chapterId: string) =>
  apiRequest<unknown>(apiPath(ecPath('learning/chapters'), chapterId, 'start'), {
    method: 'POST',
    body: {},
  });
export interface AttemptInput {
  questionId?: string;
  chapterId?: string;
  gameType?: string;
  answer?: string;
  selectedOptionId?: string;
  answers?: { questionId: string; answer?: string; selectedOptionId?: string }[];
}
export const submitAttempt = (input: AttemptInput) =>
  apiRequest<AnyRecord>(ecPath('learning/attempts'), { method: 'POST', body: input });
export const startGame = (type: GameType) =>
  apiRequest<unknown>(apiPath(ecPath('games'), type, 'start'), {
    method: 'POST',
    body: {},
  });
export const getWrongAnswers = () =>
  apiRequest<unknown>(ecPath('wrong-answers'), { params: { maxResultCount: 50 } });
export const practiceWrongAnswers = () =>
  apiRequest<unknown>(ecPath('wrong-answers/practice'), { method: 'POST', body: {} });
export const getSrsQueue = () => apiRequest<unknown>(ecPath('srs/queue'));
export const reviewSrs = (cardId: string, grade: number) =>
  apiRequest<AnyRecord>(ecPath('srs/review'), {
    method: 'POST',
    body: { cardId, vocabularyId: cardId, grade, rating: grade },
  });
export const getVocabulary = () =>
  apiRequest<unknown>(ecPath('vocabulary'), { params: { maxResultCount: 50 } });
