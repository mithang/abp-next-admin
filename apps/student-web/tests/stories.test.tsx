import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  StoriesLibraryFeature,
  StoryPlayerFeature,
  answeredCount,
  buildCompleteAnswers,
  coverEmoji,
  isNarratorRole,
  isQuizComplete,
  parseStories,
  parseStoryCompleteResult,
  parseStoryDetail,
  pickNextStory,
  roleLayout,
  stageKey,
  storyTitle,
} from '@/features/stories';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: {
    stories: vi.fn(),
    storyDaily: vi.fn(),
    story: vi.fn(),
    completeStory: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const storiesMock = vi.mocked(endpoints.stories);
const storyDailyMock = vi.mocked(endpoints.storyDaily);
const storyMock = vi.mocked(endpoints.story);
const completeStoryMock = vi.mocked(endpoints.completeStory);

const LIST = {
  totalCount: 3,
  items: [
    {
      id: 's2',
      titleVi: 'Chuyến tàu đêm',
      titleEn: 'The Night Train',
      stage: 3,
      level: 'B1',
      summaryVi: 'Một chuyến tàu đầy bất ngờ.',
      coverIcon: '🚂',
      estimatedMinutes: 6,
      xpReward: 30,
      spiritStoneReward: 5,
      isPublished: true,
      isDailyToday: false,
      sortOrder: 2,
      bubbleCount: 12,
      questionCount: 4,
      myBestScore: 80,
      myCompleted: true,
    },
    {
      id: 's1',
      titleVi: 'Ở quán cà phê',
      titleEn: 'At the Coffee Shop',
      stage: 1,
      level: 'A1',
      summaryVi: 'Mia gọi một ly cà phê sữa.',
      summaryEn: 'Mia orders a milk coffee.',
      coverIcon: '☕',
      estimatedMinutes: 4,
      xpReward: 20,
      spiritStoneReward: 3,
      isPublished: true,
      isDailyToday: true,
      sortOrder: 1,
      bubbleCount: 8,
      questionCount: 3,
      myCompleted: false,
    },
    {
      id: 'hidden',
      titleVi: 'Truyện chưa xuất bản',
      stage: 1,
      isPublished: false,
      sortOrder: 0,
    },
  ],
};

const DETAIL = {
  ...LIST.items[1],
  script: [
    {
      role: 'Narrator',
      textEn: 'Mia walks into a small coffee shop.',
      textVi: 'Mia bước vào một quán cà phê nhỏ.',
      ttsText: 'Mia walks into a small coffee shop.',
      voicePitch: 1,
      voiceRate: 0.95,
    },
    {
      role: 'Mia',
      textEn: 'Hello! Can I have a milk coffee, please?',
      textVi: 'Xin chào! Cho tôi một ly cà phê sữa nhé?',
      ttsText: 'Hello! Can I have a milk coffee, please?',
      voicePitch: 1.2,
      voiceRate: 0.9,
    },
    {
      role: 'Tom',
      textEn: 'Sure! Would you like it hot or iced?',
      textVi: 'Được chứ! Bạn muốn nóng hay đá?',
      ttsText: 'Sure! Would you like it hot or iced?',
      voicePitch: 0.8,
      voiceRate: 1,
    },
  ],
  vocabulary: [
    {
      word: 'iced',
      phonetic: '/aɪst/',
      meaningVi: 'có đá',
      exampleEn: 'I would like an iced coffee.',
    },
  ],
  questions: [
    {
      questionVi: 'Mia gọi đồ uống gì?',
      questionEn: 'What does Mia order?',
      options: ['Milk coffee', 'Orange juice', 'Hot tea'],
    },
    {
      questionVi: 'Tom hỏi Mia điều gì?',
      questionEn: 'What does Tom ask Mia?',
      options: ['Her name', 'Hot or iced', 'The price'],
    },
  ],
};

function wrap(ui: React.ReactNode, locale: 'vi' | 'en' = 'vi') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider
        locale={locale}
        messages={locale === 'en' ? enMessages : viMessages}
      >
        {ui}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom không có scrollIntoView / speechSynthesis thật.
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
});

describe('stories parse thuần', () => {
  it('parseStories bỏ truyện chưa xuất bản, sắp theo sortOrder', () => {
    const { totalCount, items } = parseStories(LIST);
    expect(totalCount).toBe(3);
    expect(items.map((story) => story.id)).toEqual(['s1', 's2']);
    expect(items[0]?.isDailyToday).toBe(true);
    expect(items[1]?.myBestScore).toBe(80);
  });

  it('parseStoryDetail đọc script/vocabulary/questions, bỏ mục rỗng', () => {
    const detail = parseStoryDetail({
      ...DETAIL,
      script: [...DETAIL.script, { role: 'Ghost', textEn: '' }],
      questions: [...DETAIL.questions, { questionVi: 'Thiếu đáp án', options: [] }],
    });
    expect(detail.script).toHaveLength(3);
    expect(detail.script[1]?.voicePitch).toBe(1.2);
    expect(detail.vocabulary[0]?.word).toBe('iced');
    expect(detail.questions).toHaveLength(2);
    expect(detail.questions[0]?.options).toEqual(['Milk coffee', 'Orange juice', 'Hot tea']);
  });

  it('parseStoryCompleteResult + stageKey + coverEmoji + storyTitle', () => {
    expect(
      parseStoryCompleteResult({
        score: 100,
        totalQuestions: 2,
        correctCount: 2,
        xpAwarded: 20,
        spiritStoneAwarded: 3,
        alreadyCompleted: false,
        bestScore: 100,
        passed: true,
      }),
    ).toMatchObject({ score: 100, xpAwarded: 20, passed: true });
    expect(stageKey(1)).toBe('stage1');
    expect(stageKey(4)).toBe('stage4');
    expect(stageKey(9)).toBeUndefined();
    expect(coverEmoji('☕')).toBe('☕');
    expect(coverEmoji('coffee-cup')).toBeUndefined();
    expect(coverEmoji(undefined)).toBeUndefined();
    const story = parseStories(LIST).items[0]!;
    expect(storyTitle(story, 'vi')).toBe('Ở quán cà phê');
    expect(storyTitle(story, 'en')).toBe('At the Coffee Shop');
  });

  it('roleLayout: vai đầu trái, vai hai phải, vai ba quay lại trái; narrator riêng', () => {
    const layout = roleLayout([
      { role: 'Mia', textEn: 'Hi' },
      { role: 'Tom', textEn: 'Hello' },
      { role: 'Mia', textEn: 'Again' },
      { role: 'Anna', textEn: 'Hey' },
    ]);
    expect(layout.get('Mia')?.side).toBe('left');
    expect(layout.get('Tom')?.side).toBe('right');
    expect(layout.get('Anna')?.side).toBe('left');
    expect(isNarratorRole('Narrator')).toBe(true);
    expect(isNarratorRole('Người kể chuyện')).toBe(true);
    expect(isNarratorRole('Mia')).toBe(false);
  });

  it('quiz state: answeredCount/isQuizComplete/buildCompleteAnswers/pickNextStory', () => {
    expect(answeredCount([0, null, 2])).toBe(2);
    expect(isQuizComplete([0, 1], 2)).toBe(true);
    expect(isQuizComplete([0, null], 2)).toBe(false);
    expect(buildCompleteAnswers([1, null], 3)).toEqual([1, -1, -1]);
    const items = parseStories(LIST).items;
    // s1 chưa hoàn thành nhưng là truyện hiện tại → truyện tiếp theo là s2.
    expect(pickNextStory(items, 's1')?.id).toBe('s2');
    // Đang ở s2 → ưu tiên truyện chưa hoàn thành s1.
    expect(pickNextStory(items, 's2')?.id).toBe('s1');
    expect(pickNextStory([], 's1')).toBeUndefined();
  });
});

describe('thư viện truyện', () => {
  it('hiện truyện hôm nay, lưới thẻ, lọc theo học đoạn', async () => {
    storiesMock.mockResolvedValue(LIST);
    storyDailyMock.mockResolvedValue(DETAIL);
    wrap(<StoriesLibraryFeature />);

    expect(await screen.findByText('Truyện & nghe hằng ngày')).toBeTruthy();
    expect(await screen.findByText('Truyện hôm nay')).toBeTruthy();
    // Tiêu đề truyện hôm nay xuất hiện ở hero + thẻ trong lưới.
    expect(screen.getAllByText('Ở quán cà phê').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Chuyến tàu đêm')).toBeTruthy();
    expect(screen.getByText(/Đã hoàn thành · Điểm tốt nhất 80/)).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành 1/2 truyện')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Nâng cao/ }));
    await waitFor(() => expect(screen.queryByText('Ở quán cà phê')).toBeTruthy()); // hero vẫn còn
    expect(screen.getByText('Chuyến tàu đêm')).toBeTruthy();
    expect(screen.getByText('1 truyện')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Cao cấp/ }));
    expect(
      await screen.findByText('Chưa có truyện nào ở học đoạn này. Thử chọn học đoạn khác nhé!'),
    ).toBeTruthy();
  });

  it('daily lỗi vẫn hiện thư viện, truyện hôm nay lấy từ isDailyToday', async () => {
    storiesMock.mockResolvedValue(LIST);
    storyDailyMock.mockRejectedValue(new Error('404'));
    wrap(<StoriesLibraryFeature />, 'en');
    expect(await screen.findByText('Daily stories & listening')).toBeTruthy();
    expect(await screen.findByText("Today's story")).toBeTruthy();
    expect(screen.getAllByText('At the Coffee Shop').length).toBeGreaterThanOrEqual(2);
  });
});

describe('player truyện', () => {
  it('hiện dần bong bóng, từ vựng, quiz từng câu rồi kết quả thưởng', async () => {
    storyMock.mockResolvedValue(DETAIL);
    storiesMock.mockResolvedValue(LIST);
    completeStoryMock.mockResolvedValue({
      score: 100,
      totalQuestions: 2,
      correctCount: 2,
      xpAwarded: 20,
      spiritStoneAwarded: 3,
      alreadyCompleted: false,
      bestScore: 100,
      passed: true,
    });
    wrap(<StoryPlayerFeature storyId="s1" />);

    // Bong bóng đầu (narrator) hiện trước, chưa hiện thoại Mia/Tom.
    expect(await screen.findByText('Mia walks into a small coffee shop.')).toBeTruthy();
    expect(screen.queryByText(/Can I have a milk coffee/)).toBeNull();
    // Bản dịch tiếng Việt mặc định hiện ở locale vi.
    expect(screen.getByText('Mia bước vào một quán cà phê nhỏ.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/ }));
    expect(await screen.findByText(/Can I have a milk coffee/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(await screen.findByText(/Would you like it hot or iced/)).toBeTruthy();

    // Từ vựng + CTA quiz sau khi đọc hết.
    expect(screen.getByText('Từ vựng trong truyện')).toBeTruthy();
    expect(screen.getByText('iced')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Làm câu hỏi hiểu bài/ }));

    expect(await screen.findByText('Mia gọi đồ uống gì?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Milk coffee/ }));
    fireEvent.click(screen.getByRole('button', { name: /Câu tiếp theo/ }));
    expect(await screen.findByText('Tom hỏi Mia điều gì?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Hot or iced/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nộp bài/ }));

    expect(await screen.findByText('Hoàn thành truyện!')).toBeTruthy();
    expect(completeStoryMock).toHaveBeenCalledWith('s1', [0, 1]);
    expect(screen.getByText('Đúng 2/2 câu')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Truyện tiếp theo/ })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Về thư viện truyện/ }).length).toBeGreaterThanOrEqual(1);
  });

  it('đã nhận thưởng trước đó → hiện thông báo alreadyCompleted', async () => {
    storyMock.mockResolvedValue({ ...DETAIL, questions: [DETAIL.questions[0]] });
    storiesMock.mockResolvedValue(LIST);
    completeStoryMock.mockResolvedValue({
      score: 100,
      totalQuestions: 1,
      correctCount: 1,
      xpAwarded: 0,
      spiritStoneAwarded: 0,
      alreadyCompleted: true,
      bestScore: 100,
      passed: true,
    });
    wrap(<StoryPlayerFeature storyId="s1" />);
    expect(await screen.findByText('Mia walks into a small coffee shop.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Hiện tất cả/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Làm câu hỏi hiểu bài/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Milk coffee/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nộp bài/ }));
    expect(await screen.findByText(/đã nhận thưởng của truyện này trước đó/)).toBeTruthy();
  });
});
