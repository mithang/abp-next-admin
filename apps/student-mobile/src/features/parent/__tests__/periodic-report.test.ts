import {
  buildShareText,
  formatPeriodRange,
  formatScore,
  localizedList,
  localizedSummary,
  parsePeriodicReports,
  toPercent,
} from '../periodic-report';

const labels = {
  title: 'Báo cáo tuần/tháng',
  attendance: 'Tỉ lệ chuyên cần',
  homework: 'Bài tập đã nộp',
  correctRate: 'Câu trả lời đúng',
  xp: 'XP nhận được',
  stars: 'Sao nhận được',
};

describe('parsePeriodicReports (GET parent/reports/periodic)', () => {
  it('đọc đầy đủ contract B7, rate 0–1 và 0–100 đều về phần trăm', () => {
    const [report] = parsePeriodicReports({
      items: [
        {
          period: 'week',
          periodStart: '2026-12-07T00:00:00Z',
          periodEnd: '2026-12-13T23:59:59Z',
          generatedAt: '2026-12-12T00:00:00Z',
          student: { id: 's1', fullName: 'Nguyễn Văn An', code: 'HV001', className: 'Kids 1' },
          attendance: {
            present: 3,
            late: 1,
            online: 1,
            absentExcused: 0,
            absentUnexcused: 1,
            total: 6,
            rate: 0.8333,
          },
          homework: { submitted: 4, total: 5, rate: 80, averageScore: 8.5 },
          learning: {
            attemptsCompleted: 7,
            questionsAnswered: 40,
            correctCount: 32,
            correctRate: 0.8,
            xpEarned: 350,
            starsEarned: 12,
          },
          mastery: [{ skill: 'Listening', cefrLevel: 'A2', score: 0.72 }],
          strengths: ['Từ vựng', { skill: 'Speaking', score: 85 }],
          weaknesses: [{ topic: 'Grammar', score: 0.45 }],
          teacherComments: [
            { date: '2026-12-10T00:00:00Z', source: 'Cô Lan', text: 'Tiến bộ rõ.' },
          ],
          outstandingAmount: 1500000,
          remainingSessions: 9,
          upcomingSessions: [{ topic: 'Unit 5', date: '2026-12-14T18:00:00Z' }],
          highlightsVi: ['Đạt chuỗi 5 ngày'],
          concernsVi: ['Nghỉ 1 buổi không phép'],
          recommendationsVi: ['Ôn 10 phút mỗi tối'],
          summaryVi: 'Tuần này An học tốt.',
          summaryEn: 'An did well this week.',
          shareTextVi: 'Báo cáo tuần của An…',
        },
      ],
    });
    expect(report.studentName).toBe('Nguyễn Văn An');
    expect(report.studentMeta).toBe('HV001 · Kids 1');
    expect(report.attendance.ratePercent).toBe(83);
    expect(report.homework.ratePercent).toBe(80);
    expect(report.homework.averageScore).toBe(8.5);
    expect(report.learning.correctRatePercent).toBe(80);
    expect(report.mastery).toEqual([{ label: 'Listening · A2', scorePercent: 72 }]);
    expect(report.strengths).toEqual([
      { label: 'Từ vựng', scorePercent: null },
      { label: 'Speaking', scorePercent: 85 },
    ]);
    expect(report.weaknesses).toEqual([{ label: 'Grammar', scorePercent: 45 }]);
    expect(report.teacherComments[0].text).toBe('Tiến bộ rõ.');
    expect(report.outstandingAmount).toBe(1500000);
    expect(report.remainingSessions).toBe(9);
    expect(report.upcomingSessions[0].title).toBe('Unit 5');
    expect(report.key).toContain('s1-week');
  });

  it('thiếu rate thì suy từ số đếm; thiếu dữ liệu → null thay vì 0%', () => {
    const [report] = parsePeriodicReports({
      items: [
        {
          period: 'month',
          student: { id: 's2', fullName: 'Bình' },
          attendance: { present: 8, late: 1, online: 0, absentExcused: 1, absentUnexcused: 0 },
          homework: { submitted: 3, total: 4 },
          learning: { questionsAnswered: 10, correctCount: 9 },
        },
      ],
    });
    expect(report.period).toBe('month');
    expect(report.attendance.total).toBe(10);
    expect(report.attendance.ratePercent).toBe(90);
    expect(report.homework.ratePercent).toBe(75);
    expect(report.homework.averageScore).toBeNull();
    expect(report.learning.correctRatePercent).toBe(90);
    expect(report.remainingSessions).toBeNull();
    expect(report.highlightsVi).toEqual([]);
  });

  it('rỗng/lỗi shape/item không có học viên → bỏ qua, không vỡ màn hình', () => {
    expect(parsePeriodicReports(null)).toEqual([]);
    expect(parsePeriodicReports(undefined)).toEqual([]);
    expect(parsePeriodicReports({ items: [] })).toEqual([]);
    expect(parsePeriodicReports({ items: [{}] })).toEqual([]);
    expect(parsePeriodicReports({ items: [{ attendance: { present: 1 } }] })).toEqual([]);
  });
});

describe('toPercent / format', () => {
  it('chuẩn hoá và kẹp 0–100', () => {
    expect(toPercent(0)).toBe(0);
    expect(toPercent(1)).toBe(100);
    expect(toPercent(55)).toBe(55);
    expect(toPercent(140)).toBe(100);
    expect(toPercent(null, 1, 4)).toBe(25);
    expect(toPercent(null, 0, 0)).toBeNull();
    expect(toPercent(null)).toBeNull();
  });

  it('formatScore bỏ .0, formatPeriodRange ghép khoảng ngày', () => {
    expect(formatScore(8)).toBe('8');
    expect(formatScore(8.46)).toBe('8.5');
    expect(formatScore(null)).toBe('');
    expect(formatPeriodRange('', '', 'vi')).toBe('');
    expect(formatPeriodRange('2026-12-07T12:00:00', '2026-12-13T12:00:00', 'vi')).toContain('–');
  });
});

describe('localized + buildShareText', () => {
  const [report] = parsePeriodicReports({
    items: [
      {
        student: { id: 's1', fullName: 'An' },
        attendance: { present: 5, total: 5, rate: 1 },
        homework: { submitted: 4, total: 5 },
        learning: { questionsAnswered: 10, correctCount: 8, xpEarned: 120, starsEarned: 6 },
        highlightsVi: ['Nổi bật Vi'],
        summaryVi: 'Tóm tắt Vi',
        summaryEn: 'Summary En',
        shareTextVi: 'Nội dung chia sẻ sẵn',
      },
    ],
  });

  it('ưu tiên shareTextVi backend soạn sẵn để gửi Zalo', () => {
    expect(buildShareText(report, 'vi', labels)).toBe('Nội dung chia sẻ sẵn');
    // Chưa có shareTextEn thì vẫn dùng bản Vi thay vì trống.
    expect(buildShareText(report, 'en', labels)).toBe('Nội dung chia sẻ sẵn');
  });

  it('thiếu shareText thì tự dựng từ số liệu', () => {
    const text = buildShareText({ ...report, shareTextVi: '', shareTextEn: '' }, 'vi', labels);
    expect(text).toContain('Báo cáo tuần/tháng — An');
    expect(text).toContain('Tóm tắt Vi');
    expect(text).toContain('Tỉ lệ chuyên cần: 100%');
    expect(text).toContain('Bài tập đã nộp: 4/5');
    expect(text).toContain('Câu trả lời đúng: 80%');
    expect(text).toContain('XP nhận được: 120');
  });

  it('localizedList/Summary lùi về bản còn lại khi thiếu bản theo ngôn ngữ', () => {
    expect(localizedSummary(report, 'en')).toBe('Summary En');
    expect(localizedSummary(report, 'vi')).toBe('Tóm tắt Vi');
    expect(localizedList(report.highlightsVi, report.highlightsEn, 'en')).toEqual(['Nổi bật Vi']);
    expect(localizedList([], ['Hi'], 'vi')).toEqual(['Hi']);
  });
});
