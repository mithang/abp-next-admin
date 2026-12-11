import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const getHomeworks = () =>
  apiRequest<unknown>(ecPath('homeworks'), { params: { maxResultCount: 50 } });
/** POST homeworks/{id}/submit {content}. */
export const submitHomework = (id: string, content: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('homeworks'), id, 'submit'), {
    method: 'POST',
    body: { homeworkId: id, content },
  });

/** Placement thích ứng: start → {attemptId, question}; answer → câu tiếp/kết quả CEFR. */
export const startPlacement = () =>
  apiRequest<AnyRecord>(ecPath('placement/start'), { method: 'POST', body: {} });
export const answerPlacement = (attemptId: string, questionId: string, answerJson: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('placement'), attemptId, 'answer'), {
    method: 'POST',
    body: { questionId, answer: answerJson },
  });
export const getPlacementResult = (attemptId: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('placement'), attemptId, 'result'));

export const getLessons = () =>
  apiRequest<unknown>(ecPath('lessons'), { params: { maxResultCount: 50 } });
export const getExams = () =>
  apiRequest<unknown>(ecPath('exams'), { params: { maxResultCount: 50 } });
