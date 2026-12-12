import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  PeriodicReportsSection,
  buildShareText,
  formatPercent,
  normalizePercent,
  parsePeriodicReport,
  parsePeriodicReports,
} from '@/features/periodic-reports';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: { parentPeriodicReports: vi.fn() },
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

const parentPeriodicReports = vi.mocked(endpoints.parentPeriodicReports);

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

const fullItem = {
  period: 'week',
  periodStart: '2026-12-07T00:00:00Z',
  periodEnd: '2026-12-13T00:00:00Z',
  generatedAt: '2026-12-12T01:00:00Z',
  student: { id: 's1', fullName: 'Nguyễn Văn An', className: 'IELTS Foundation A1' },
  attendance: {
    present: 3,
    late: 1,
    online: 0,
    absentExcused: 0,
    absentUnexcused: 0,
    total: 4,
    rate: 92,
  },
  homework: { submitted: 5, total: 6, rate: 83.3, averageScore: 8.5 },
  learning: {
    attemptsCompleted: 12,
    questionsAnswered: 120,
    correctCount: 96,
    correctRate: 80,
    xpEarned: 450,
    starsEarned: 21,
  },
  mastery: [
    { nameVi: 'Từ vựng', nameEn: 'Vocabulary', percent: 88 },
    { skillName: 'Ngữ pháp', masteryRate: 0.64 },
  ],
  strengths: ['Phát âm rõ', { nameVi: 'Chăm làm bài', nameEn: 'Diligent homework' }],
  weaknesses: ['Hay quên -s số nhiều'],
  teacherComments: [
    { date: '2026-12-10T00:00:00Z', source: 'Cô Lan', text: 'An tiến bộ rõ rệt tuần này.' },
  ],
  outstandingAmount: 1500000,
  remainingSessions: 6,
  upcomingSessions: [
    {
      startTime: '2026-12-14T12:00:00Z',
      className: 'IELTS Foundation A1',
      teacherName: 'Cô Lan',
      roomName: 'Phòng 3',
    },
  ],
  highlightsVi: ['Đạt chuỗi 7 ngày học'],
  concernsVi: ['Một buổi đi muộn'],
  recommendationsVi: ['Nhắc con ôn 10 từ mỗi tối'],
  summaryVi: 'Tuần này An học đều và tiến bộ.',
  summaryEn: 'An studied consistently and improved this week.',
  shareTextVi: 'Báo cáo tuần của Nguyễn Văn An: chuyên cần 92%.',
};

describe('parse/format báo cáo tuần-tháng (B7)', () => {
  it('normalizePercent: 0–1 quy đổi, kẹp 0–100, thiếu → undefined', () => {
    expect(normalizePercent(0.92)).toBe(92);
    expect(normalizePercent(92)).toBe(92);
    expect(normalizePercent(0)).toBe(0);
    expect(normalizePercent(140)).toBe(100);
    expect(normalizePercent(-5)).toBe(0);
    expect(normalizePercent(undefined)).toBeUndefined();
    expect(normalizePercent(Number.NaN)).toBeUndefined();
  });

  it('formatPercent theo locale, thiếu → —', () => {
    expect(formatPercent(92, 'vi')).toBe('92%');
    expect(formatPercent(83.333, 'vi')).toBe('83,3%');
    expect(formatPercent(83.333, 'en')).toBe('83.3%');
    expect(formatPercent(undefined, 'vi')).toBe('—');
  });

  it('parse đầy đủ theo contract', () => {
    const report = parsePeriodicReport(fullItem);
    expect(report.student.fullName).toBe('Nguyễn Văn An');
    expect(report.attendance.rate).toBe(92);
    expect(report.homework.averageScore).toBe(8.5);
    expect(report.learning.xpEarned).toBe(450);
    expect(report.mastery[1]?.percent).toBe(64);
    expect(report.strengths[1]?.en).toBe('Diligent homework');
    expect(report.teacherComments[0]?.source).toBe('Cô Lan');
    expect(report.highlightsVi).toEqual(['Đạt chuỗi 7 ngày học']);
  });

  it('parse phòng thủ: null/thiếu field/sai kiểu không vỡ', () => {
    expect(parsePeriodicReports(null)).toEqual([]);
    expect(parsePeriodicReports(undefined)).toEqual([]);
    expect(parsePeriodicReports({ items: null })).toEqual([]);
    const [report] = parsePeriodicReports({
      items: [
        {
          student: null,
          attendance: 'oops',
          homework: { submitted: '3', total: null, rate: '0.5' },
          learning: null,
          mastery: [null, 42, { percent: 'x' }],
          strengths: 'không phải mảng',
          teacherComments: [{ text: '' }, null, 'Nhận xét dạng chuỗi'],
          highlightsVi: [null, '', 'Điểm sáng'],
          outstandingAmount: null,
        },
      ],
    });
    expect(report?.student.fullName).toBeUndefined();
    expect(report?.attendance.rate).toBeUndefined();
    expect(report?.homework.submitted).toBe(3);
    expect(report?.homework.rate).toBe(50);
    expect(report?.mastery).toEqual([]);
    expect(report?.strengths).toEqual([]);
    expect(report?.teacherComments).toEqual([{ text: 'Nhận xét dạng chuỗi' }]);
    expect(report?.highlightsVi).toEqual(['Điểm sáng']);
    expect(report?.outstandingAmount).toBeUndefined();
  });

  it('buildShareText: ưu tiên shareTextVi, thiếu thì tự dựng từ số liệu', () => {
    expect(buildShareText(parsePeriodicReport(fullItem))).toBe(fullItem.shareTextVi);
    const built = buildShareText(
      parsePeriodicReport({ ...fullItem, shareTextVi: null }),
    );
    expect(built).toContain('Báo cáo tuần của Nguyễn Văn An');
    expect(built).toContain('Chuyên cần: 92%');
    expect(built).toContain('Học phí còn nợ');
    expect(built).toContain('Buổi học còn lại: 6');
  });
});

describe('PeriodicReportsSection (B7)', () => {
  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove('periodic-print-mode');
  });
  beforeEach(() => {
    parentPeriodicReports.mockReset();
  });

  it('hiển thị thẻ đầy đủ tiếng Việt + toggle sang tháng gọi lại endpoint', async () => {
    parentPeriodicReports.mockResolvedValue({ items: [fullItem] });
    wrap(<PeriodicReportsSection />);
    expect(await screen.findByText('Nguyễn Văn An')).toBeTruthy();
    expect(screen.getByText('Báo cáo tuần / tháng')).toBeTruthy();
    expect(screen.getByText('92%')).toBeTruthy();
    expect(screen.getByText('5/6')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText(/450 XP/)).toBeTruthy();
    expect(screen.getByText('Tuần này An học đều và tiến bộ.')).toBeTruthy();
    expect(screen.getByText('An tiến bộ rõ rệt tuần này.')).toBeTruthy();
    expect(screen.getByText(/1\.500\.000/)).toBeTruthy();
    expect(screen.getByText('Đạt chuỗi 7 ngày học')).toBeTruthy();
    expect(parentPeriodicReports).toHaveBeenCalledWith('week');

    fireEvent.click(screen.getByRole('button', { name: 'Tháng' }));
    await waitFor(() => expect(parentPeriodicReports).toHaveBeenCalledWith('month'));
    expect(await screen.findByText('Báo cáo tháng')).toBeTruthy();
  });

  it('copy Zalo thành công qua clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    parentPeriodicReports.mockResolvedValue({ items: [fullItem] });
    wrap(<PeriodicReportsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Sao chép gửi Zalo/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(fullItem.shareTextVi));
    expect(await screen.findByText(/Đã sao chép/)).toBeTruthy();
  });

  it('clipboard lỗi → hiện ô copy tay chứa shareTextVi', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    document.execCommand = vi.fn().mockReturnValue(false);
    parentPeriodicReports.mockResolvedValue({ items: [fullItem] });
    wrap(<PeriodicReportsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Sao chép gửi Zalo/ }));
    const fallback = await screen.findByLabelText(/Nội dung báo cáo để sao chép/);
    expect((fallback as HTMLTextAreaElement).value).toBe(fullItem.shareTextVi);
    expect(screen.getByText(/không cho sao chép tự động/)).toBeTruthy();
  });

  it('nút In gắn class print-target rồi gọi window.print', async () => {
    const print = vi.fn();
    window.print = print;
    parentPeriodicReports.mockResolvedValue({ items: [fullItem] });
    const { container } = wrap(<PeriodicReportsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /In \/ Lưu PDF/ }));
    expect(print).toHaveBeenCalled();
    expect(container.querySelector('.periodic-print-target')).toBeTruthy();
    expect(document.documentElement.classList.contains('periodic-print-mode')).toBe(true);
  });

  it('rỗng → empty state; lỗi → error + thử lại tải được', async () => {
    parentPeriodicReports.mockResolvedValueOnce({ items: [] });
    const first = wrap(<PeriodicReportsSection />);
    expect(await screen.findByText(/Chưa có báo cáo cho kỳ này/)).toBeTruthy();
    first.unmount();

    parentPeriodicReports
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ items: [fullItem] });
    wrap(<PeriodicReportsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Thử lại/ }));
    expect(await screen.findByText('Nguyễn Văn An')).toBeTruthy();
  });

  it('locale en: summaryEn, highlightsVi kèm nhãn In Vietnamese', async () => {
    parentPeriodicReports.mockResolvedValue({ items: [fullItem] });
    wrap(<PeriodicReportsSection />, 'en');
    expect(
      await screen.findByText('An studied consistently and improved this week.'),
    ).toBeTruthy();
    expect(screen.getByText('Đạt chuỗi 7 ngày học')).toBeTruthy();
    expect(screen.getAllByText('In Vietnamese').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Copy for Zalo/ })).toBeTruthy();
  });
});
