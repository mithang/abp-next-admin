import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  CertificatesFeature,
  VerifyCertificateFeature,
  buildCertificateShareText,
  classStatusKey,
  examTypeKey,
  formatGrade,
  formatScore,
  isRevoked,
  parseCertificate,
  parseCertificateVerification,
  parseCertificates,
  parseTranscript,
} from '@/features/certificates';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: {
    parentChildren: vi.fn(),
    parentCertificates: vi.fn(),
    parentTranscript: vi.fn(),
    verifyCertificate: vi.fn(),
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

const parentChildren = vi.mocked(endpoints.parentChildren);
const parentCertificates = vi.mocked(endpoints.parentCertificates);
const parentTranscript = vi.mocked(endpoints.parentTranscript);
const verifyCertificate = vi.mocked(endpoints.verifyCertificate);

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

const issuedCert = {
  id: 'c1',
  studentId: 's1',
  studentName: 'Nguyễn Văn An',
  studentCode: 'HV001',
  classId: 'cl1',
  className: 'IELTS Foundation A1',
  courseId: 'co1',
  courseName: 'IELTS Foundation',
  certificateNo: 'EC-2026-0001',
  verificationCode: 'EC-VERIFY-123',
  status: 'Issued',
  issuedAt: '2026-12-12T00:00:00Z',
  finalScore: 8.5,
  grade: 'Excellent',
  cefrLevel: 'B2',
  attendancePercent: 92,
  homeworkPercent: 0.85,
  examPercent: 88,
  masteryPercent: 90,
  revokeReason: null,
  note: null,
};

const revokedCert = {
  ...issuedCert,
  id: 'c2',
  certificateNo: 'EC-2026-0002',
  verificationCode: 'EC-VERIFY-999',
  status: 'Revoked',
  revokeReason: 'Cấp nhầm lớp',
};

const transcript = {
  studentId: 's1',
  studentName: 'Nguyễn Văn An',
  studentCode: 'HV001',
  cefrLevel: 'B2',
  classes: [
    {
      classId: 'cl1',
      className: 'IELTS Foundation A1',
      courseId: 'co1',
      courseName: 'IELTS Foundation',
      courseCefrLevel: 'B2',
      status: 'Completed',
      enrolledAt: '2026-09-01T00:00:00Z',
      attendancePercent: 92,
      homeworkPercent: 85,
      examPercent: 88,
      masteryPercent: 90,
      finalScore: 8.5,
      grade: 'Excellent',
    },
  ],
  exams: [
    {
      examId: 'e1',
      title: 'Thi cuối khóa IELTS Foundation',
      type: 'Final',
      score: 42,
      maxScore: 50,
      percent: 84,
      cefrResult: 'B2',
      submittedAt: '2026-12-10T00:00:00Z',
    },
  ],
  masteryBySkill: [
    { skill: 'Listening', topic: 'Part 1', cefrLevel: 'B2', score: 88 },
    { skill: 'Speaking', topic: 'Part 2', cefrLevel: 'B1', score: 0.76 },
  ],
  certificates: [issuedCert],
};

describe('helper chứng chỉ/bảng điểm (B10)', () => {
  it('formatGrade: xếp loại contract → vi/en, lạ giữ nguyên, thiếu → —', () => {
    expect(formatGrade('Excellent', 'vi')).toBe('Xuất sắc');
    expect(formatGrade('Good', 'vi')).toBe('Giỏi');
    expect(formatGrade('Fair', 'vi')).toBe('Khá');
    expect(formatGrade('Pass', 'vi')).toBe('Đạt');
    expect(formatGrade('Excellent', 'en')).toBe('Excellent');
    expect(formatGrade('good', 'en')).toBe('Good');
    expect(formatGrade('Distinction', 'vi')).toBe('Distinction');
    expect(formatGrade(undefined, 'vi')).toBe('—');
    expect(formatGrade('', 'en')).toBe('—');
  });

  it('formatScore + isRevoked', () => {
    expect(formatScore(8.5, 'vi')).toBe('8,5');
    expect(formatScore(8.5, 'en')).toBe('8.5');
    expect(formatScore(9, 'vi')).toBe('9');
    expect(formatScore(undefined, 'vi')).toBe('—');
    expect(isRevoked({ status: 'Revoked' })).toBe(true);
    expect(isRevoked({ status: 'Issued' })).toBe(false);
    expect(isRevoked({})).toBe(false);
  });

  it('buildCertificateShareText: tiếng Việt kèm mã xác thực + link kiểm chứng', () => {
    const text = buildCertificateShareText(
      parseCertificate(issuedCert),
      'https://example.test/verify-certificate/EC-VERIFY-123',
    );
    expect(text).toContain('Chứng chỉ hoàn thành khóa học của Nguyễn Văn An');
    expect(text).toContain('Khóa học: IELTS Foundation');
    expect(text).toContain('Trình độ CEFR: B2');
    expect(text).toContain('Xếp loại: Xuất sắc');
    expect(text).toContain('Điểm cuối khóa: 8,5');
    expect(text).toContain('Số hiệu chứng chỉ: EC-2026-0001');
    expect(text).toContain('Mã xác thực: EC-VERIFY-123');
    expect(text).toContain(
      'Kiểm chứng tại: https://example.test/verify-certificate/EC-VERIFY-123',
    );
    // Thiếu field vẫn dựng được, không chứa undefined.
    const minimal = buildCertificateShareText({ verificationCode: 'X1' });
    expect(minimal).toContain('Mã xác thực: X1');
    expect(minimal).not.toContain('undefined');
  });

  it('parse: chứng chỉ/bảng điểm đúng contract, phần trăm 0–1 quy đổi', () => {
    const cert = parseCertificate(issuedCert);
    expect(cert.attendancePercent).toBe(92);
    expect(cert.homeworkPercent).toBe(85);
    expect(parseCertificates({ totalCount: 1, items: [issuedCert] })).toHaveLength(1);
    expect(parseCertificates(null)).toEqual([]);

    const parsed = parseTranscript(transcript);
    expect(parsed.classes[0]?.grade).toBe('Excellent');
    expect(parsed.exams[0]?.percent).toBe(84);
    expect(parsed.masteryBySkill[1]?.score).toBe(76);
    expect(parsed.certificates).toHaveLength(1);
    expect(parseTranscript(undefined).classes).toEqual([]);
  });

  it('parseCertificateVerification: valid + Revoked → không còn hiệu lực', () => {
    expect(
      parseCertificateVerification({ valid: true, status: 'Issued' }).valid,
    ).toBe(true);
    expect(
      parseCertificateVerification({ valid: true, status: 'Revoked' }).valid,
    ).toBe(false);
    expect(parseCertificateVerification({ valid: false }).valid).toBe(false);
    expect(parseCertificateVerification(null).valid).toBe(false);
  });

  it('classStatusKey/examTypeKey: map giá trị contract, lạ → null', () => {
    expect(classStatusKey('Active')).toBe('classStatusActive');
    expect(classStatusKey('Completed')).toBe('classStatusCompleted');
    expect(classStatusKey('SomethingElse')).toBeNull();
    expect(examTypeKey('Final')).toBe('examTypeFinal');
    expect(examTypeKey('Placement')).toBe('examTypePlacement');
    expect(examTypeKey('Weird')).toBeNull();
  });
});

describe('trang Chứng chỉ & bảng điểm (B10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    parentChildren.mockRejectedValue(new Error('not a parent'));
  });
  afterEach(() => cleanup());

  it('học viên: thẻ chứng chỉ + bảng điểm lớp/thi/mastery, copy mã + chia sẻ copy shareText', async () => {
    parentCertificates.mockResolvedValue({ totalCount: 1, items: [issuedCert] });
    parentTranscript.mockResolvedValue(transcript);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    wrap(<CertificatesFeature />);

    expect(await screen.findByText('Chứng chỉ hoàn thành khóa học')).toBeTruthy();
    expect(parentCertificates).toHaveBeenCalledWith(undefined);
    expect(parentTranscript).toHaveBeenCalledWith(undefined);
    expect(screen.getByText('Nguyễn Văn An')).toBeTruthy();
    expect(screen.getByText('EC-VERIFY-123')).toBeTruthy();
    expect(screen.getByText('EC-2026-0001')).toBeTruthy();
    expect(screen.getAllByText(/Xuất sắc/).length).toBeGreaterThan(0);
    // Bảng điểm theo lớp + bài thi + mastery.
    expect(screen.getByText('Bảng điểm theo lớp')).toBeTruthy();
    expect(screen.getByText('Thi cuối khóa IELTS Foundation')).toBeTruthy();
    expect(screen.getByText(/Listening · Part 1/)).toBeTruthy();
    expect(screen.getByText('42 / 50')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Sao chép mã xác thực/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('EC-VERIFY-123'));
    expect(await screen.findByText('Đã sao chép mã xác thực!')).toBeTruthy();

    // jsdom không có navigator.share → fallback copy shareText tiếng Việt.
    fireEvent.click(screen.getByRole('button', { name: /Chia sẻ chứng chỉ/ }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining('Mã xác thực: EC-VERIFY-123'),
      ),
    );
    expect(
      await screen.findByText(/Đã sao chép nội dung chia sẻ/),
    ).toBeTruthy();
  });

  it('chứng chỉ Revoked: hiện rõ đã thu hồi + lý do, ẩn nút chia sẻ/copy mã', async () => {
    parentCertificates.mockResolvedValue({ items: [revokedCert] });
    parentTranscript.mockResolvedValue({ ...transcript, certificates: [] });

    wrap(<CertificatesFeature />);

    expect((await screen.findAllByText('Đã thu hồi')).length).toBeGreaterThan(0);
    expect(screen.getByText(/Lý do thu hồi: Cấp nhầm lớp/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Chia sẻ chứng chỉ/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép mã xác thực/ })).toBeNull();
    expect(
      screen.getByRole('button', { name: /In \/ Tải chứng chỉ/ }),
    ).toBeTruthy();
  });

  it('phụ huynh nhiều con: chọn con → gọi API với studentId của con', async () => {
    parentChildren.mockResolvedValue([
      { studentId: 's1', studentName: 'Nguyễn Văn An' },
      { studentId: 's2', studentName: 'Nguyễn Thị Bình' },
    ]);
    parentCertificates.mockResolvedValue({ items: [] });
    parentTranscript.mockResolvedValue({
      studentId: 's1',
      classes: [],
      exams: [],
      masteryBySkill: [],
      certificates: [],
    });

    wrap(<CertificatesFeature />);

    const select = await screen.findByLabelText('Chọn con');
    await waitFor(() => expect(parentCertificates).toHaveBeenCalledWith('s1'));
    fireEvent.change(select, { target: { value: 's2' } });
    await waitFor(() => expect(parentCertificates).toHaveBeenCalledWith('s2'));
    await waitFor(() => expect(parentTranscript).toHaveBeenCalledWith('s2'));
    expect(await screen.findByText(/Chưa có chứng chỉ nào/)).toBeTruthy();
    expect(screen.getByText(/Chưa có dữ liệu bảng điểm/)).toBeTruthy();
  });

  it('cả hai API lỗi → error state thân thiện có nút thử lại', async () => {
    parentCertificates.mockRejectedValue(new Error('boom'));
    parentTranscript.mockRejectedValue(new Error('boom'));

    wrap(<CertificatesFeature />);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thử lại/ })).toBeTruthy();
  });

  it('tiếng Anh: nhãn xếp loại + tiêu đề EN đầy đủ', async () => {
    parentCertificates.mockResolvedValue({ items: [issuedCert] });
    parentTranscript.mockResolvedValue(transcript);

    wrap(<CertificatesFeature />, 'en');

    expect(await screen.findByText('Certificates & transcript')).toBeTruthy();
    expect(
      await screen.findByText('Certificate of course completion'),
    ).toBeTruthy();
    expect(screen.getAllByText(/Excellent/).length).toBeGreaterThan(0);
    expect(screen.getByText('Transcript by class')).toBeTruthy();
  });
});

describe('xác thực chứng chỉ công khai (B10)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('mã hợp lệ từ URL → hiện chứng chỉ hợp lệ + chi tiết', async () => {
    verifyCertificate.mockResolvedValue({
      valid: true,
      status: 'Issued',
      studentName: 'Nguyễn Văn An',
      courseName: 'IELTS Foundation',
      className: 'IELTS Foundation A1',
      cefrLevel: 'B2',
      grade: 'Excellent',
      finalScore: 8.5,
      issuedAt: '2026-12-12T00:00:00Z',
      certificateNo: 'EC-2026-0001',
    });

    wrap(<VerifyCertificateFeature initialCode="EC-VERIFY-123" />);

    expect(await screen.findByText('Chứng chỉ hợp lệ')).toBeTruthy();
    expect(verifyCertificate).toHaveBeenCalledWith('EC-VERIFY-123');
    expect(screen.getByText('Nguyễn Văn An')).toBeTruthy();
    expect(screen.getByText(/EC-2026-0001/)).toBeTruthy();
  });

  it('mã bị thu hồi/không tồn tại → báo rõ không hợp lệ', async () => {
    verifyCertificate.mockResolvedValue({ valid: false, status: 'Revoked' });

    wrap(<VerifyCertificateFeature initialCode="EC-VERIFY-999" />);

    expect(await screen.findByText('Chứng chỉ đã bị thu hồi')).toBeTruthy();
  });
});
