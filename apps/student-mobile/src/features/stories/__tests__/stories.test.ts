import {
  allAnswered,
  answeredCount,
  assignBubbleSides,
  clampVoice,
  correctPercent,
  coverKind,
  emptyAnswers,
  formatStoryScore,
  localizedQuestion,
  localizedStorySummary,
  localizedStoryTitle,
  nextRevealCount,
  parseCompleteResult,
  parseStoryDetail,
  parseStoryList,
  readingProgress,
  roleColorIndexes,
  setAnswer,
  starsForResult,
} from '../stories';

const summary = {
  id: 'story-1',
  titleVi: 'Chú mèo đi lạc',
  titleEn: 'The Lost Cat',
  stage: 2,
  level: 'A2',
  summaryVi: 'Mimi tìm đường về nhà.',
  summaryEn: 'Mimi finds her way home.',
  coverIcon: '🐱',
  estimatedMinutes: 5,
  xpReward: 30,
  spiritStoneReward: 5,
  isPublished: true,
  isDailyToday: true,
  sortOrder: 2,
  bubbleCount: 8,
  questionCount: 3,
  myBestScore: 90,
  myCompleted: true,
  completionCount: 128,
};

const detail = {
  ...summary,
  script: [
    { role: 'Narrator', textEn: 'One sunny morning...', textVi: 'Một buổi sáng nắng đẹp...', ttsText: 'One sunny morning', voicePitch: 0.9, voiceRate: 0.85 },
    { role: 'Mimi', textEn: 'Where am I?', textVi: 'Mình đang ở đâu?', voicePitch: 1.6, voiceRate: 1 },
    { role: 'Tom', textEn: 'I can help you!', textVi: 'Tớ giúp cậu được!', voicePitch: 0.7, voiceRate: 0.95 },
    { role: 'Mimi', textEn: 'Thank you, Tom!', textVi: 'Cảm ơn Tom!' },
    { role: 'Grandma', textEn: 'Come home, dear.', textVi: 'Về nhà thôi cháu.' },
    { role: '', textEn: '', textVi: '' },
  ],
  vocabulary: [
    { word: 'lost', phonetic: '/lɒst/', meaningVi: 'bị lạc', exampleEn: 'The cat is lost.' },
    { word: '', meaningVi: 'rỗng' },
  ],
  questions: [
    { questionVi: 'Mimi bị gì?', questionEn: 'What happened to Mimi?', options: ['Bị lạc', 'Đi ngủ', 'Đi học'] },
    { questionVi: 'Ai giúp Mimi?', questionEn: 'Who helps Mimi?', options: [{ text: 'Tom' }, { text: 'Grandma' }] },
    { questionVi: 'Câu thiếu lựa chọn', options: ['Một'] },
  ],
};

describe('parseStoryList (GET stories)', () => {
  it('đọc đầy đủ contract B12, truyện hôm nay lên đầu rồi theo sortOrder', () => {
    const { totalCount, items } = parseStoryList({
      totalCount: 3,
      items: [
        { ...summary, id: 'b', isDailyToday: false, sortOrder: 1 },
        { ...summary, id: 'a', isDailyToday: false, sortOrder: 3 },
        summary,
      ],
    });
    expect(totalCount).toBe(3);
    expect(items.map((s) => s.id)).toEqual(['story-1', 'b', 'a']);
    expect(items[0]).toMatchObject({
      titleVi: 'Chú mèo đi lạc',
      stage: 2,
      level: 'A2',
      estimatedMinutes: 5,
      xpReward: 30,
      spiritStoneReward: 5,
      isDailyToday: true,
      myBestScore: 90,
      myCompleted: true,
      completionCount: 128,
    });
  });

  it('bỏ truyện chưa publish/bản ghi rỗng, field thiếu -> null, stage lạ -> null', () => {
    const { totalCount, items } = parseStoryList({
      items: [
        {},
        { id: 'draft', titleVi: 'Nháp', isPublished: false },
        { id: 'x', titleEn: 'Only English', stage: 9, myBestScore: null },
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'x',
      titleVi: '',
      stage: null,
      estimatedMinutes: null,
      myBestScore: null,
      isPublished: true,
      myCompleted: false,
    });
    expect(totalCount).toBe(1);
    expect(parseStoryList(null)).toEqual({ totalCount: 0, items: [] });
  });
});

describe('parseStoryDetail (GET stories/daily | stories/{id})', () => {
  it('đọc script/vocabulary/questions, bỏ bong bóng/từ/câu rỗng, options object vẫn đọc được', () => {
    const parsed = parseStoryDetail(detail);
    expect(parsed?.script).toHaveLength(5);
    expect(parsed?.script[1]).toMatchObject({
      role: 'Mimi',
      textEn: 'Where am I?',
      ttsText: 'Where am I?',
      voicePitch: 1.6,
      voiceRate: 1,
    });
    expect(parsed?.vocabulary).toEqual([
      { word: 'lost', phonetic: '/lɒst/', meaningVi: 'bị lạc', exampleEn: 'The cat is lost.' },
    ]);
    expect(parsed?.questions).toHaveLength(2);
    expect(parsed?.questions[1].options).toEqual(['Tom', 'Grandma']);
  });

  it('pitch/rate thiếu hoặc quá đà được kẹp về khoảng TTS an toàn', () => {
    const parsed = parseStoryDetail({
      ...detail,
      script: [
        { role: 'A', textEn: 'Hi', voicePitch: 99, voiceRate: 0.01 },
        { role: 'B', textEn: 'Hello' },
      ],
    });
    expect(parsed?.script[0]).toMatchObject({ voicePitch: 2, voiceRate: 0.5 });
    expect(parsed?.script[1]).toMatchObject({ voicePitch: 1, voiceRate: 0.92 });
    expect(clampVoice(null, null)).toEqual({ pitch: 1, rate: 0.92 });
    expect(clampVoice(0, -1)).toEqual({ pitch: 1, rate: 0.92 });
  });

  it('detail rỗng/không có id-tiêu đề -> null', () => {
    expect(parseStoryDetail(null)).toBeNull();
    expect(parseStoryDetail({})).toBeNull();
    expect(parseStoryDetail({ id: 'x' })).toBeNull();
  });
});

describe('parseCompleteResult (POST stories/{id}/complete)', () => {
  it('đọc điểm/thưởng/alreadyCompleted/passed', () => {
    expect(
      parseCompleteResult({
        score: 90,
        totalQuestions: 3,
        correctCount: 3,
        xpAwarded: 30,
        spiritStoneAwarded: 5,
        alreadyCompleted: false,
        bestScore: 90,
        passed: true,
      }),
    ).toEqual({
      score: 90,
      totalQuestions: 3,
      correctCount: 3,
      xpAwarded: 30,
      spiritStoneAwarded: 5,
      alreadyCompleted: false,
      bestScore: 90,
      passed: true,
    });
  });

  it('field thiếu -> 0/null an toàn, correctCount không vượt tổng', () => {
    expect(parseCompleteResult({ totalQuestions: 2, correctCount: 5 })).toMatchObject({
      score: null,
      correctCount: 2,
      xpAwarded: 0,
      alreadyCompleted: false,
      bestScore: null,
      passed: false,
    });
    expect(parseCompleteResult(null).totalQuestions).toBe(0);
  });
});

describe('logic player truyện', () => {
  it('vai chia 2 phía theo thứ tự xuất hiện, kể chuyện ở giữa, màu ổn định theo vai', () => {
    const script = parseStoryDetail(detail)?.script ?? [];
    expect(assignBubbleSides(script)).toEqual(['center', 'left', 'right', 'left', 'left']);
    expect(roleColorIndexes(script)).toEqual([-1, 0, 1, 0, 2]);
  });

  it('hiện dần bong bóng và tiến độ đọc không vượt tổng', () => {
    expect(nextRevealCount(1, 5)).toBe(2);
    expect(nextRevealCount(5, 5)).toBe(5);
    expect(nextRevealCount(1, 0)).toBe(0);
    expect(readingProgress(1, 4)).toBe(25);
    expect(readingProgress(9, 4)).toBe(100);
    expect(readingProgress(0, 0)).toBe(100);
  });

  it('đáp án quiz: chọn, đếm, kiểm tra trả lời đủ và trong khoảng option', () => {
    const questions = parseStoryDetail(detail)?.questions ?? [];
    let answers = emptyAnswers(questions.length);
    expect(answers).toEqual([-1, -1]);
    expect(allAnswered(answers, questions)).toBe(false);
    answers = setAnswer(answers, 0, 0);
    answers = setAnswer(answers, 1, 1);
    expect(answeredCount(answers)).toBe(2);
    expect(allAnswered(answers, questions)).toBe(true);
    expect(allAnswered([0, 9], questions)).toBe(false);
    expect(setAnswer(answers, 5, 0)).toBe(answers);
    expect(allAnswered([], [])).toBe(true);
  });

  it('phần trăm đúng, sao kết quả và format điểm', () => {
    expect(correctPercent(3, 3)).toBe(100);
    expect(correctPercent(1, 3)).toBe(33);
    expect(correctPercent(0, 0)).toBeNull();
    expect(starsForResult({ correctCount: 3, totalQuestions: 3, passed: true })).toBe(3);
    expect(starsForResult({ correctCount: 2, totalQuestions: 3, passed: true })).toBe(1);
    expect(starsForResult({ correctCount: 0, totalQuestions: 3, passed: false })).toBe(0);
    expect(starsForResult({ correctCount: 0, totalQuestions: 0, passed: true })).toBe(3);
    expect(formatStoryScore(90)).toBe('90');
    expect(formatStoryScore(8.50)).toBe('8.5');
    expect(formatStoryScore(null)).toBe('');
  });

  it('tiêu đề/tóm tắt/câu hỏi theo ngôn ngữ, thiếu bản dịch lấy bản còn lại', () => {
    const parsed = parseStoryDetail(detail);
    expect(parsed && localizedStoryTitle(parsed, 'vi')).toBe('Chú mèo đi lạc');
    expect(parsed && localizedStoryTitle(parsed, 'en')).toBe('The Lost Cat');
    expect(parsed && localizedStorySummary(parsed, 'en')).toBe('Mimi finds her way home.');
    expect(localizedStoryTitle({ titleVi: '', titleEn: 'Only EN' }, 'vi')).toBe('Only EN');
    const q = parsed?.questions[0];
    expect(q && localizedQuestion(q, 'vi')).toBe('Mimi bị gì?');
    expect(q && localizedQuestion(q, 'en')).toBe('What happened to Mimi?');
  });

  it('coverIcon: tên icon nội bộ, glyph/emoji, giá trị lạ fallback icon sách', () => {
    expect(coverKind('book')).toEqual({ type: 'icon', name: 'book' });
    expect(coverKind('🐱')).toEqual({ type: 'glyph', glyph: '🐱' });
    expect(coverKind('https://example.com/cover.png')).toEqual({ type: 'icon', name: 'book' });
    expect(coverKind('')).toEqual({ type: 'icon', name: 'book' });
  });
});
