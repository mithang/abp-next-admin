import { describe, expect, it } from 'vitest';
import {
  checkExplanation,
  correctAnswerDisplayFromJson,
  parseCheckAnswerFeedback,
} from '@/lib/learning/question';

const question = {
  id: 'q1',
  type: 2,
  options: [
    { id: 'a', textVi: 'quả táo', textEn: 'apple' },
    { id: 'b', textVi: 'quả cam', textEn: 'orange' },
    { id: 'l1', textEn: 'cat' },
    { id: 'r1', textVi: 'con mèo' },
    { id: 'w1', textEn: 'I' },
    { id: 'w2', textEn: 'am' },
  ],
};

describe('B6 check-answer feedback', () => {
  it('parse đúng contract response của backend', () => {
    const feedback = parseCheckAnswerFeedback({
      attemptId: 'att1',
      questionId: 'q1',
      isCorrect: false,
      correctAnswerJson: '{"optionIds":["a"]}',
      explanationVi: 'Apple là quả táo.',
      explanationEn: 'Apple means quả táo.',
      alreadyChecked: true,
      checkedCount: 3,
      totalQuestions: 10,
      correctCount: 2,
    });
    expect(feedback).toMatchObject({
      attemptId: 'att1',
      questionId: 'q1',
      isCorrect: false,
      alreadyChecked: true,
      checkedCount: 3,
      totalQuestions: 10,
      correctCount: 2,
    });
  });

  it('thiếu isCorrect → null để client không khóa đáp án / không suy luận', () => {
    expect(parseCheckAnswerFeedback({ correctAnswerJson: '{"text":"x"}' })).toBeNull();
    expect(parseCheckAnswerFeedback(null)).toBeNull();
    expect(parseCheckAnswerFeedback('oops')).toBeNull();
  });

  it('render đáp án đúng theo loại: optionIds / text / sequence / pairs', () => {
    expect(correctAnswerDisplayFromJson(question, '{"optionIds":["a"]}', 'vi')).toBe('quả táo');
    expect(correctAnswerDisplayFromJson(question, '{"optionIds":["a"]}', 'en')).toBe('apple');
    expect(correctAnswerDisplayFromJson(question, '{"text":"hello"}', 'vi')).toBe('hello');
    expect(correctAnswerDisplayFromJson(question, '{"sequence":["w1","w2"]}', 'vi')).toBe('I am');
    expect(correctAnswerDisplayFromJson(question, '{"pairs":[["l1","r1"]]}', 'vi')).toBe(
      'cat → con mèo',
    );
    expect(correctAnswerDisplayFromJson(question, undefined, 'vi')).toBeUndefined();
    expect(correctAnswerDisplayFromJson(question, 'not-json', 'vi')).toBe('not-json');
  });

  it('giải thích theo ngôn ngữ UI, fallback ngôn ngữ còn lại', () => {
    const both = { explanationVi: 'Giải thích VI', explanationEn: 'Explanation EN' };
    expect(checkExplanation(both, 'vi')).toBe('Giải thích VI');
    expect(checkExplanation(both, 'en')).toBe('Explanation EN');
    expect(checkExplanation({ explanationEn: 'Only EN' }, 'vi')).toBe('Only EN');
    expect(checkExplanation({ explanationVi: 'Chỉ VI' }, 'en')).toBe('Chỉ VI');
    expect(checkExplanation({}, 'vi')).toBeUndefined();
  });
});
