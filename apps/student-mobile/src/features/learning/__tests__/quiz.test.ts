import { parseOptions, questionText } from '../QuizPlayer';
import { GAME_TYPES } from '../api';

describe('QuizPlayer helpers', () => {
  it('parse options dạng object và string', () => {
    expect(parseOptions({ options: [{ id: 'a', text: 'Apple' }] })).toEqual([
      { id: 'a', label: 'Apple' },
    ]);
    expect(parseOptions({ answers: ['Yes', 'No'] })).toEqual([
      { id: 'Yes', label: 'Yes' },
      { id: 'No', label: 'No' },
    ]);
    expect(parseOptions({})).toEqual([]);
  });
  it('questionText nhiều biến thể', () => {
    expect(questionText({ prompt: 'Choose' })).toBe('Choose');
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
