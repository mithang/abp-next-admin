import { describe, expect, it } from 'vitest';
import {
  isConcurrencyPayload,
  parseApiError,
  parseWrappedEnvelopeError,
} from '@/lib/api/client';
import { asList, chapterState, num, str } from '@/lib/api/types';
import { buildAttemptPayload } from '@/lib/learning/question';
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

  it('nhận diện envelope 409 xung đột đồng thời để retry GET', () => {
    expect(isConcurrencyPayload({ code: '409', result: null })).toBe(true);
    expect(isConcurrencyPayload({ code: '0', result: [] })).toBe(false);
    expect(isConcurrencyPayload(null)).toBe(false);
  });

  it('envelope lỗi HTTP 200 (vd tự giới thiệu) thành ApiError, thành công/DTO thường thì không', () => {
    const error = parseWrappedEnvelopeError({
      code: 'ReferralSelfReferral',
      message: 'Bạn không thể tự giới thiệu chính mình.',
      details: null,
      result: null,
    });
    expect(error?.message).toContain('tự giới thiệu');
    expect(error?.code).toBe('ReferralSelfReferral');
    expect(parseWrappedEnvelopeError({ code: '409', result: null })?.status).toBe(409);
    expect(parseWrappedEnvelopeError({ code: '0', message: 'OK', result: { id: '1' } })).toBeNull();
    // DTO thật có field code + key khác không bị nhầm là envelope lỗi.
    expect(parseWrappedEnvelopeError({ code: 'EC-ANH26X', totalReferred: 2 })).toBeNull();
    expect(parseWrappedEnvelopeError(null)).toBeNull();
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

import {
  buildUserAnswerJson,
  questionKind,
  selectionComplete,
} from '@/lib/learning/question';

describe('Lesson player contract', () => {
  it('userAnswerJson đúng schema chấm điểm backend', () => {
    expect(buildUserAnswerJson({ selectedOptionId: 'b' })).toBe('{"optionIds":["b"]}');
    expect(buildUserAnswerJson({ sequenceIds: ['a', 'c'] })).toBe('{"sequence":["a","c"]}');
    expect(buildUserAnswerJson({ pairs: [['l1', 'r2']] })).toBe('{"pairs":[["l1","r2"]]}');
    expect(buildUserAnswerJson({ textAnswer: ' hello ' })).toBe('{"text":"hello"}');
  });

  it('map 10 loại câu hỏi từ enum số và tên string', () => {
    expect(questionKind({ type: 1 })).toBe('match');
    expect(questionKind({ type: 7 })).toBe('sentence');
    expect(questionKind({ type: 8 })).toBe('listening');
    expect(questionKind({ type: 10 })).toBe('story');
    expect(questionKind({ type: 'VocabularyMeaningMatch' })).toBe('match');
    expect(questionKind({ type: 'SentenceBuilding' })).toBe('sentence');
  });

  it('ghép cặp/ghép câu chỉ hoàn thành khi đủ', () => {
    const match = {
      type: 1,
      options: [
        { id: 'l1', textEn: 'apple' },
        { id: 'l2', textEn: 'book' },
        { id: 'r1', textVi: 'táo' },
        { id: 'r2', textVi: 'sách' },
      ],
    };
    expect(selectionComplete(match, { pairs: [['l1', 'r1']] })).toBe(false);
    expect(
      selectionComplete(match, {
        pairs: [
          ['l1', 'r1'],
          ['l2', 'r2'],
        ],
      }),
    ).toBe(true);
    // Câu match seed demo dạng chọn 1 đáp án (không cột trái l*) vẫn kiểm tra được.
    const matchChoice = {
      type: 1,
      options: [
        { id: 'a', textVi: 'quả táo', textEn: 'quả táo' },
        { id: 'b', textVi: 'quả cam', textEn: 'quả cam' },
      ],
    };
    expect(selectionComplete(matchChoice, {})).toBe(false);
    expect(selectionComplete(matchChoice, { selectedOptionId: 'b' })).toBe(true);
    const sentence = { type: 7, options: [{ id: 'a' }, { id: 'b' }] };
    expect(selectionComplete(sentence, { sequenceIds: ['a'] })).toBe(false);
    expect(selectionComplete(sentence, { sequenceIds: ['a', 'b'] })).toBe(true);
  });
});
