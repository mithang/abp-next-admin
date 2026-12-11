import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

/** AI chưa cấu hình key: backend trả EnglishCenter:AiNotConfigured, UI hiện thông báo thân thiện. */
export const getAiQuota = () => apiRequest<AnyRecord>(ecPath('ai/quota'));
/** AiTextDto { text, targetText } → AiResultDto { result, score }. */
export const scorePronunciation = (input: { text?: string; audioUri?: string | null; durationMs?: number }) =>
  apiRequest<AnyRecord>(ecPath('ai/pronunciation'), {
    method: 'POST',
    body: { text: input.text ?? '', targetText: input.text ?? '' },
  });
export const scoreWriting = (input: { prompt?: string; text: string }) =>
  apiRequest<AnyRecord>(ecPath('ai/writing'), {
    method: 'POST',
    body: { text: input.text, topic: input.prompt ?? '' },
  });
export const explainAnswer = (input: { question?: string; correctAnswer?: string; studentAnswer?: string }) =>
  apiRequest<AnyRecord>(ecPath('ai/explain'), {
    method: 'POST',
    body: {
      question: input.question ?? '',
      correctAnswer: input.correctAnswer ?? '',
      studentAnswer: input.studentAnswer ?? '',
    },
  });
