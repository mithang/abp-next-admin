import { parseOptions, questionText } from '../QuizPlayer';
import { GAME_TYPES, feedbackExplanation, parseCheckAnswerFeedback } from '../api';
import {
  answerLabels,
  buildAnswerJson,
  matchColumns,
  questionKind,
  seededShuffle,
} from '../answers';

describe('QuizPlayer helpers', () => {
  it('parse options dạng object và string', () => {
    expect(parseOptions({ options: [{ id: 'a', text: 'Apple' }] })[0]).toMatchObject({
      id: 'a',
      label: 'Apple',
    });
    expect(parseOptions({ answers: ['Yes', 'No'] }).map((o) => o.id)).toEqual(['Yes', 'No']);
    expect(parseOptions({})).toEqual([]);
  });
  it('options song ngữ theo ngôn ngữ hiển thị', () => {
    const q = { options: [{ id: 'a', textVi: 'táo', textEn: 'apple' }] };
    expect(parseOptions(q, 'vi')[0].label).toBe('táo');
    expect(parseOptions(q, 'en')[0].label).toBe('apple');
  });
  it('questionText nhiều biến thể + song ngữ', () => {
    expect(questionText({ prompt: 'Choose' })).toBe('Choose');
    expect(questionText({ promptVi: 'Chọn', promptEn: 'Choose' }, 'vi')).toBe('Chọn');
    expect(questionText({ promptVi: 'Chọn', promptEn: 'Choose' }, 'en')).toBe('Choose');
  });
  it('đủ 5 trò chơi theo contract', () => {
    expect(GAME_TYPES).toEqual([
      'daily-listening',
      'sentence-builder',
      'word-match',
      'vocab-challenge',
      'grammar-battle',
    ]);
  });
});

describe('question kinds + answer json (contract backend)', () => {
  it('map enum số 1-10 sang loại câu hỏi', () => {
    expect(questionKind({ type: 1 })).toBe('match');
    expect(questionKind({ type: 7 })).toBe('sentence');
    expect(questionKind({ type: 8 })).toBe('listening');
    expect(questionKind({ type: 10 })).toBe('story');
    expect(questionKind({ type: 'GrammarTense' })).toBe('grammar');
    expect(questionKind({ type: 'SentenceBuilding' })).toBe('sentence');
  });
  it('build UserAnswerJson đúng schema', () => {
    expect(buildAnswerJson({ optionIds: ['b'] })).toBe('{"optionIds":["b"]}');
    expect(buildAnswerJson({ sequence: ['a', 'c'] })).toBe('{"sequence":["a","c"]}');
    expect(buildAnswerJson({ pairs: [['l1', 'r2']] })).toBe('{"pairs":[["l1","r2"]]}');
    expect(buildAnswerJson({ text: 'hello' })).toBe('{"text":"hello"}');
  });
  it('tách cột ghép nghĩa l/r và trộn ổn định', () => {
    const options = parseOptions({
      options: [
        { id: 'l1', textEn: 'apple' },
        { id: 'l2', textEn: 'book' },
        { id: 'r1', textEn: 'quả táo' },
        { id: 'r2', textEn: 'quyển sách' },
      ],
    });
    const cols = matchColumns(options);
    expect(cols?.left.map((o) => o.id)).toEqual(['l1', 'l2']);
    expect(cols?.right.map((o) => o.id)).toEqual(['r1', 'r2']);
    expect(seededShuffle([1, 2, 3, 4], 'seed')).toEqual(seededShuffle([1, 2, 3, 4], 'seed'));
    expect(matchColumns(parseOptions({ options: [{ id: 'a', text: 'x' }] }))).toBeNull();
  });
  it('nhãn đáp án đúng/mình chọn cho màn xem lại', () => {
    const q = {
      options: [
        { id: 'a', textVi: 'một', textEn: 'one' },
        { id: 'b', textVi: 'hai', textEn: 'two' },
      ],
    };
    expect(answerLabels(q, '{"optionIds":["b"]}', 'vi')).toBe('hai');
    expect(answerLabels(q, '{"sequence":["b","a"]}', 'en')).toBe('two one');
    expect(answerLabels(q, undefined)).toBe('');
  });
});

describe('check-answer feedback từng câu (B6)', () => {
  const raw = {
    attemptId: 'att-1',
    questionId: 'q-1',
    isCorrect: false,
    correctAnswerJson: '{"optionIds":["b"]}',
    explanationVi: 'Vì b mới đúng.',
    explanationEn: 'Because b is correct.',
    alreadyChecked: false,
    checkedCount: 1,
    totalQuestions: 5,
    correctCount: 0,
  };
  it('parse đúng contract', () => {
    expect(parseCheckAnswerFeedback(raw)).toEqual(raw);
    expect(parseCheckAnswerFeedback({ ...raw, alreadyChecked: true })?.alreadyChecked).toBe(true);
  });
  it('thiếu isCorrect thì null — client không suy luận đúng/sai', () => {
    const { isCorrect: _drop, ...rest } = raw;
    expect(parseCheckAnswerFeedback(rest)).toBeNull();
    expect(parseCheckAnswerFeedback(null)).toBeNull();
    expect(parseCheckAnswerFeedback({ isCorrect: 'true' })).toBeNull();
  });
  it('correctAnswerJson dạng object được stringify để render nhãn', () => {
    const fb = parseCheckAnswerFeedback({ ...raw, correctAnswerJson: { pairs: [['l1', 'r1']] } });
    expect(fb?.correctAnswerJson).toBe('{"pairs":[["l1","r1"]]}');
  });
  it('giải thích theo ngôn ngữ UI + fallback', () => {
    const fb = parseCheckAnswerFeedback(raw)!;
    expect(feedbackExplanation(fb, 'vi')).toBe('Vì b mới đúng.');
    expect(feedbackExplanation(fb, 'en')).toBe('Because b is correct.');
    const onlyVi = parseCheckAnswerFeedback({ ...raw, explanationEn: '' })!;
    expect(feedbackExplanation(onlyVi, 'en')).toBe('Vì b mới đúng.');
  });
  it('nhãn đáp án đúng cho pairs/text/sequence', () => {
    const q = {
      options: [
        { id: 'l1', textVi: 'apple', textEn: 'apple' },
        { id: 'r1', textVi: 'quả táo', textEn: 'apple (vi)' },
      ],
    };
    expect(answerLabels(q, '{"pairs":[["l1","r1"]]}', 'vi')).toBe('apple = quả táo');
    expect(answerLabels(q, '{"text":"hello"}', 'vi')).toBe('hello');
  });
});
