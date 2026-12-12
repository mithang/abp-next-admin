import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  ReferralFeature,
  normalizePhone,
  normalizeReferralStatus,
  parseReferralApply,
  parseReferralMe,
  pickShareText,
  validateReferralForm,
} from '@/features/referral';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: {
    referralMe: vi.fn(),
    referralApply: vi.fn(),
  },
}));

// copyText dùng chung từ periodic-reports kéo theo i18n/navigation — mock như league/certificates.
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

const referralMeMock = vi.mocked(endpoints.referralMe);
const referralApplyMock = vi.mocked(endpoints.referralApply);
const writeTextMock = vi.fn();

const ME = {
  code: 'MINH2026',
  shareTextVi: 'Học tiếng Anh cùng mình nhé! Nhập mã MINH2026 khi đăng ký học thử.',
  shareTextEn: 'Learn English with me! Enter code MINH2026 when you book a trial.',
  rewardPerConversion: 200,
  totalReferred: 3,
  pendingCount: 1,
  convertedCount: 1,
  rewardedCount: 1,
  totalRewardSpiritStones: 200,
  referrals: [
    {
      id: 'r1',
      referredNameMasked: 'Nguyễn V*** A*',
      status: 'Rewarded',
      rewardSpiritStones: 200,
      creationTime: '2026-12-01T09:00:00',
      convertedTime: '2026-12-05T09:00:00',
    },
    {
      id: 'r2',
      referredNameMasked: 'Trần T*** H*',
      status: 'Pending',
      rewardSpiritStones: 200,
      creationTime: '2026-12-10T09:00:00',
      convertedTime: null,
    },
    {
      id: 'r3',
      referredNameMasked: 'Lê V*** C*',
      status: 'Rejected',
      rewardSpiritStones: 0,
      creationTime: '2026-11-20T09:00:00',
      convertedTime: null,
    },
  ],
};

function wrap(locale: 'vi' | 'en' = 'vi') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale={locale} messages={locale === 'en' ? enMessages : viMessages}>
        <ReferralFeature />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  referralMeMock.mockResolvedValue(ME);
  referralApplyMock.mockResolvedValue({
    id: 'r4',
    status: 'Pending',
    alreadyExisted: false,
    leadId: 'lead-1',
  });
  writeTextMock.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: writeTextMock },
    configurable: true,
  });
});

afterEach(() => cleanup());

describe('referral parse/validate thuần', () => {
  it('parseReferralMe theo contract + sắp xếp mới nhất trước', () => {
    const me = parseReferralMe(ME);
    expect(me.code).toBe('MINH2026');
    expect(me.rewardPerConversion).toBe(200);
    expect(me.totalRewardSpiritStones).toBe(200);
    expect(me.referrals.map((entry) => entry.id)).toEqual(['r2', 'r1', 'r3']);
    expect(me.referrals[1]).toMatchObject({ status: 'Rewarded', rewardSpiritStones: 200 });
    expect(pickShareText(me, 'vi')).toContain('MINH2026');
    expect(pickShareText(me, 'en')).toContain('Learn English');
    // Thiếu shareTextEn thì fallback bản tiếng Việt.
    expect(pickShareText({ ...me, shareTextEn: undefined }, 'en')).toBe(me.shareTextVi);
  });

  it('status + apply result + SĐT + validate form', () => {
    expect(normalizeReferralStatus('Pending')).toBe('Pending');
    expect(normalizeReferralStatus('rewarded')).toBe('Rewarded');
    expect(normalizeReferralStatus('Rejected')).toBe('Rejected');
    expect(normalizeReferralStatus(2)).toBe('Unknown');
    expect(
      parseReferralApply({ id: 'r9', status: 'Pending', alreadyExisted: true, leadId: 'l9' }),
    ).toEqual({ id: 'r9', status: 'Pending', alreadyExisted: true, leadId: 'l9' });
    expect(normalizePhone('+84 901 234 567')).toBe('0901234567');
    expect(normalizePhone('0901.234.567')).toBe('0901234567');
    expect(
      validateReferralForm({ code: ' ', referredName: 'A', referredPhone: '123', note: '' }),
    ).toEqual({ code: 'errorCode', referredName: 'errorName', referredPhone: 'errorPhone' });
    expect(
      validateReferralForm({
        code: 'MINH2026',
        referredName: 'Nguyễn Văn An',
        referredPhone: '+84 901 234 567',
        note: '',
      }),
    ).toEqual({});
  });
});

describe('trang Giới thiệu bạn bè', () => {
  it('hero mã + copy 1 chạm, copy nội dung Zalo, KPI, danh sách trạng thái tiếng Việt', async () => {
    wrap();
    expect(await screen.findByText('Giới thiệu bạn bè')).toBeTruthy();
    expect(await screen.findByText(/Mỗi bạn đăng ký học, bạn nhận 200 linh thạch/)).toBeTruthy();
    expect(screen.getByText(/Học tiếng Anh cùng mình nhé/)).toBeTruthy();

    // KPI: đã giới thiệu/đang chờ/đã đăng ký/đã nhận thưởng/tổng linh thạch.
    for (const label of [
      'Đã giới thiệu',
      'Đang chờ',
      'Đã đăng ký học',
      'Đã nhận thưởng',
      'Tổng linh thạch',
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThanOrEqual(1);
    }

    // Copy mã 1 chạm + toast.
    fireEvent.click(screen.getByRole('button', { name: /Sao chép mã giới thiệu MINH2026/ }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith('MINH2026'));
    expect(await screen.findByText('Đã sao chép mã giới thiệu!')).toBeTruthy();

    // Copy nội dung chia sẻ Zalo (shareTextVi).
    fireEvent.click(screen.getByRole('button', { name: /Sao chép nội dung gửi Zalo/ }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(ME.shareTextVi));
    expect(await screen.findByText(/Đã sao chép nội dung chia sẻ/)).toBeTruthy();

    // Danh sách + trạng thái + thưởng.
    expect(screen.getByText('Nguyễn V*** A*')).toBeTruthy();
    expect(screen.getByText('Trần T*** H*')).toBeTruthy();
    expect(screen.getByText('Không được tính')).toBeTruthy();
    expect(screen.getByText('+200 linh thạch')).toBeTruthy();
    expect(screen.getByText('Thưởng dự kiến 200 linh thạch')).toBeTruthy();
    expect(screen.getByText(/Chống gian lận:/)).toBeTruthy();
  });

  it('form prefill mã của chính học viên, nộp bạn bè + toast thành công, reset form', async () => {
    wrap();
    const codeInput = (await screen.findByLabelText('Mã giới thiệu của bạn')) as HTMLInputElement;
    await waitFor(() => expect(codeInput.value).toBe('MINH2026'));

    fireEvent.change(screen.getByLabelText('Tên của bạn mình'), {
      target: { value: 'Phạm Thu Hà' },
    });
    fireEvent.change(screen.getByLabelText('Số điện thoại của bạn mình'), {
      target: { value: '+84 912 345 678' },
    });
    fireEvent.change(screen.getByLabelText(/Ghi chú cho trung tâm/), {
      target: { value: 'Muốn học buổi tối' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi giới thiệu/ }));

    await waitFor(() =>
      expect(referralApplyMock).toHaveBeenCalledWith({
        code: 'MINH2026',
        referredName: 'Phạm Thu Hà',
        referredPhone: '0912345678',
        note: 'Muốn học buổi tối',
      }),
    );
    expect(await screen.findByText(/Đã gửi giới thiệu!/)).toBeTruthy();
    await waitFor(() =>
      expect((screen.getByLabelText('Tên của bạn mình') as HTMLInputElement).value).toBe(''),
    );
    // Mã vẫn giữ để giới thiệu tiếp.
    expect(codeInput.value).toBe('MINH2026');
  });

  it('alreadyExisted hiện thông báo riêng; validate chặn SĐT sai', async () => {
    referralApplyMock.mockResolvedValue({
      id: 'r2',
      status: 'Pending',
      alreadyExisted: true,
      leadId: 'lead-2',
    });
    wrap();
    await screen.findByText(/Mỗi bạn đăng ký học/);

    // SĐT sai → lỗi inline, không gọi API.
    fireEvent.change(screen.getByLabelText('Tên của bạn mình'), {
      target: { value: 'Trần Thị Hoa' },
    });
    fireEvent.change(screen.getByLabelText('Số điện thoại của bạn mình'), {
      target: { value: '12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi giới thiệu/ }));
    expect(await screen.findByText(/Số điện thoại chưa đúng/)).toBeTruthy();
    expect(referralApplyMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Số điện thoại của bạn mình'), {
      target: { value: '0987654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi giới thiệu/ }));
    expect(
      await screen.findByText(/Số điện thoại này đã được giới thiệu trước đó/),
    ).toBeTruthy();
    // Không ghi chú → không gửi trường note.
    expect(referralApplyMock).toHaveBeenCalledWith({
      code: 'MINH2026',
      referredName: 'Trần Thị Hoa',
      referredPhone: '0987654321',
    });
  });

  it('empty state khi chưa giới thiệu ai; bản tiếng Anh dùng shareTextEn', async () => {
    referralMeMock.mockResolvedValue({
      ...ME,
      totalReferred: 0,
      pendingCount: 0,
      convertedCount: 0,
      rewardedCount: 0,
      totalRewardSpiritStones: 0,
      referrals: [],
    });
    wrap('en');
    expect(await screen.findByText('Refer friends')).toBeTruthy();
    expect(await screen.findByText(/Learn English with me/)).toBeTruthy();
    expect(screen.getByText(/You have not referred anyone yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Refer your first friend/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Copy message for Zalo/ }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(ME.shareTextEn));
    expect(await screen.findByText(/Share message copied/)).toBeTruthy();
  });

  it('lỗi tải hiện error state + thử lại', async () => {
    referralMeMock.mockRejectedValue(new Error('boom'));
    wrap();
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeTruthy();
  });
});
