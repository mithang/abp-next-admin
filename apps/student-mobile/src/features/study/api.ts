import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const getHomeworks = () =>
  apiRequest<unknown>(ecPath('homeworks'), { params: { maxResultCount: 50 } });
export const submitHomework = (id: string, answer: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('homeworks'), id, 'submit'), {
    method: 'POST',
    body: { answer, content: answer },
  });
export const startPlacement = () =>
  apiRequest<unknown>(ecPath('placement/start'), { method: 'POST', body: {} });
export const answerPlacement = (id: string, questionId: string, answer: string) =>
  apiRequest<unknown>(apiPath(ecPath('placement'), id, 'answer'), {
    method: 'POST',
    body: { questionId, answer, selectedOptionId: answer },
  });
export const getPlacementResult = (id: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('placement'), id, 'result'));
export const getLessons = () =>
  apiRequest<unknown>(ecPath('lessons'), { params: { maxResultCount: 50 } });
export const getExams = () =>
  apiRequest<unknown>(ecPath('exams'), { params: { maxResultCount: 50 } });
