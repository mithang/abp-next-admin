import { describe, expect, it } from 'vitest';
import { parseApiError } from '@/lib/api/client';
import { asList, chapterState, num, str } from '@/lib/api/types';
import { buildAttemptPayload } from '@/components/learning/question-runner';
import { safeInternalPath } from '@/lib/utils';

describe('API client helpers', () => {
  it('parse lỗi ABP { error: { message, code } }', () => {
    const error = parseApiError(400, {
      error: { message: 'AI chưa cấu hình', code: 'EnglishCenter:AiNotConfigured' },
    });
    expect(error.message).toBe('AI chưa cấu hình');
    expect(error.isAiNotConfigured).toBe(true);
    expect(error.status).toBe(400);
  });

  it('asList chuẩn hóa list ABP { totalCount, items }', () => {
    expect(asList({ totalCount: 1, items: [{ id: '1' }] })).toEqual([{ id: '1' }]);
    expect(asList([{ id: '2' }])).toEqual([{ id: '2' }]);
    expect(asList(null)).toEqual([]);
  });

  it('đọc trường có fallback tên', () => {
    expect(str({ title: 'Chương 1' }, 'name', 'title')).toBe('Chương 1');
    expect(num({ tim: '5' }, 'hearts', 'tim')).toBe(5);
    expect(chapterState({ isLocked: true })).toBe('locked');
    expect(chapterState({ status: 'Completed' })).toBe('completed');
  });

  it('buildAttemptPayload cho trắc nghiệm và ghép câu', () => {
    expect(
      buildAttemptPayload({
        question: { id: 'q1' },
        chapterId: 'c1',
        selection: { selectedOptionId: 'o2' },
      }),
    ).toMatchObject({ questionId: 'q1', chapterId: 'c1', selectedOptionId: 'o2' });
    expect(
      buildAttemptPayload({
        question: { id: 'q2' },
        gameType: 'sentence-builder',
        selection: { orderedWords: ['I', 'am', 'a', 'student'] },
      }),
    ).toMatchObject({ answer: 'I am a student', gameType: 'sentence-builder' });
  });

  it('safeInternalPath chặn open redirect', () => {
    expect(safeInternalPath('/dashboard')).toBe('/dashboard');
    expect(safeInternalPath('//evil.example')).toBe('/dashboard');
    expect(safeInternalPath('https://evil.example')).toBe('/dashboard');
    expect(safeInternalPath(null)).toBe('/dashboard');
  });
});
