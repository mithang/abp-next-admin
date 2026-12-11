import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

/** AI chưa cấu hình key: backend trả EnglishCenter:AiNotConfigured, UI hiện thông báo thân thiện. */
export const getAiQuota = () => apiRequest<AnyRecord>(ecPath('ai/quota'));
export const scorePronunciation = (input: { text?: string; audioUri?: string | null; durationMs?: number }) =>
  apiRequest<AnyRecord>(ecPath('ai/pronunciation'), { method: 'POST', body: input });
export const scoreWriting = (input: { prompt?: string; text: string }) =>
  apiRequest<AnyRecord>(ecPath('ai/writing'), { method: 'POST', body: input });
export const explainAnswer = (input: { questionId?: string; question?: string; answer?: string }) =>
  apiRequest<AnyRecord>(ecPath('ai/explain'), { method: 'POST', body: input });
