import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';
import {
  LeaveMakeupSection,
  creditStatusKey,
  dateOnly,
  formatSlotTime,
  leaveStatusKey,
  minutesToTime,
  sortCredits,
  upcomingSessions,
} from '@/features/leave-makeup';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: {
    parentChildren: vi.fn(),
    leaveRequests: vi.fn(),
    parentLeaveRequest: vi.fn(),
    cancelLeaveRequest: vi.fn(),
    makeupCredits: vi.fn(),
    makeupSlots: vi.fn(),
    bookMakeup: vi.fn(),
    cancelMakeupBooking: vi.fn(),
  },
}));

const ep = vi.mocked(endpoints);

function wrap(ui: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="vi" messages={viMessages}>
        {ui}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

const future = new Date(Date.now() + 3 * 24 * 3600 * 1000);
const futureDay = future.toISOString().slice(0, 10);
const session = {
  id: 'sess-1',
  className: 'IELTS Foundation A1',
  date: `${futureDay}T00:00:00`,
  startMinutes: 18 * 60 + 30,
  endMinutes: 20 * 60,
  topic: 'Speaking Part 1',
  status: 'Scheduled',
};

afterEach(() => cleanup());

beforeEach(() => {
  vi.clearAllMocks();
  ep.parentChildren.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  ep.leaveRequests.mockResolvedValue({
    totalCount: 1,
    items: [
      {
        id: 'leave-1',
        studentId: 'stu-1',
        studentName: 'Nguyễn Văn An',
        sessionId: 'sess-0',
        sessionDate: '2026-12-10T00:00:00',
        sessionTopic: 'Listening',
        className: 'IELTS Foundation A1',
        fromDate: '2026-12-10T00:00:00',
        toDate: '2026-12-10T00:00:00',
        reason: 'Bị sốt',
        status: 'Pending',
        creationTime: '2026-12-09T08:00:00',
      },
    ],
  });
  ep.makeupCredits.mockResolvedValue({
    items: [
      {
        id: 'credit-1',
        studentId: 'stu-1',
        studentName: 'Nguyễn Văn An',
        sourceSessionDate: '2026-12-10T00:00:00',
        sourceClassName: 'IELTS Foundation A1',
        reason: 'Vắng có phép',
        status: 'Available',
        expiresAt: '2027-01-10T00:00:00',
      },
      {
        id: 'credit-2',
        studentId: 'stu-1',
        sourceClassName: 'IELTS Foundation A1',
        status: 'Expired',
        expiresAt: '2026-11-01T00:00:00',
      },
    ],
  });
  ep.makeupSlots.mockResolvedValue({
    items: [
      {
        sessionId: 'slot-1',
        classId: 'class-2',
        className: 'IELTS Foundation A2',
        courseName: 'IELTS Foundation',
        date: `${futureDay}T00:00:00`,
        startMinutes: 19 * 60,
        endMinutes: 20 * 60 + 30,
        teacherName: 'Cô Lan',
        roomName: 'P.201',
        topic: 'Writing Task 1',
        remainingSeats: 3,
        maxStudents: 15,
      },
    ],
  });
  ep.parentLeaveRequest.mockResolvedValue({});
  ep.bookMakeup.mockResolvedValue({});
});

describe('leave-makeup helpers (B9)', () => {
  it('minutesToTime / dateOnly / formatSlotTime', () => {
    expect(minutesToTime(18 * 60 + 30)).toBe('18:30');
    expect(minutesToTime(0)).toBe('00:00');
    expect(minutesToTime(24 * 60)).toBe('');
    expect(minutesToTime(undefined)).toBe('');
    expect(dateOnly('2026-12-14T00:00:00')).toBe('2026-12-14');
    expect(formatSlotTime('2026-12-14T00:00:00', 1110, 1200, 'vi')).toContain('18:30–20:00');
    expect(formatSlotTime('2026-12-14', undefined, undefined, 'vi')).not.toContain('·');
  });

  it('status → khóa i18n, lạ thì undefined', () => {
    expect(leaveStatusKey('Pending')).toBe('leaveStatusPending');
    expect(leaveStatusKey('Approved')).toBe('leaveStatusApproved');
    expect(leaveStatusKey('Rejected')).toBe('leaveStatusRejected');
    expect(leaveStatusKey('Cancelled')).toBe('leaveStatusCancelled');
    expect(leaveStatusKey('Whatever')).toBeUndefined();
    expect(creditStatusKey('Available')).toBe('creditStatusAvailable');
    expect(creditStatusKey('Booked')).toBe('creditStatusBooked');
    expect(creditStatusKey('Used')).toBe('creditStatusUsed');
    expect(creditStatusKey('Expired')).toBe('creditStatusExpired');
  });

  it('upcomingSessions: bỏ buổi đã qua/hủy, sắp xếp sớm trước', () => {
    const now = new Date(2026, 11, 12, 10, 0);
    const result = upcomingSessions(
      [
        { id: 'b', date: '2026-12-14', startMinutes: 1140, endMinutes: 1230 },
        { id: 'past', date: '2026-12-11', startMinutes: 1140, endMinutes: 1230 },
        { id: 'a', date: '2026-12-14', startMinutes: 540, endMinutes: 630 },
        { id: 'cancelled', date: '2026-12-15', startMinutes: 540, endMinutes: 630, status: 'Cancelled' },
      ],
      now,
    );
    expect(result.map((s) => s['id'])).toEqual(['a', 'b']);
  });

  it('sortCredits: Available/Booked trước Used/Expired', () => {
    const result = sortCredits([
      { id: 'expired', status: 'Expired', expiresAt: '2026-01-01' },
      { id: 'used', status: 'Used' },
      { id: 'booked', status: 'Booked' },
      { id: 'available', status: 'Available', expiresAt: '2027-01-01' },
    ]);
    expect(result.map((c) => c['id'])).toEqual(['available', 'booked', 'used', 'expired']);
  });

  it('i18n leaveMakeup đủ khóa vi/en', () => {
    const viKeys = Object.keys((viMessages as unknown as Record<string, object>)['leaveMakeup'] ?? {}).sort();
    const enKeys = Object.keys((enMessages as unknown as Record<string, object>)['leaveMakeup'] ?? {}).sort();
    expect(enKeys).toEqual(viKeys);
    expect(viKeys.length).toBeGreaterThan(40);
  });
});

describe('LeaveMakeupSection (B9)', () => {
  it('hiện đơn Pending (hủy được), credit còn dùng/hết hạn, gửi xin nghỉ theo buổi đúng contract', async () => {
    wrap(<LeaveMakeupSection sessions={[session]} studentId="stu-1" />);

    expect(await screen.findByText('Đang chờ duyệt')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hủy đơn' })).toBeTruthy();
    expect(await screen.findByText('Còn dùng được')).toBeTruthy();
    expect(screen.getByText('Đã hết hạn')).toBeTruthy();
    expect(screen.getByText(/Còn 1 buổi dùng được/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Con bị sốt' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi đơn xin nghỉ/ }));

    await waitFor(() =>
      expect(ep.parentLeaveRequest).toHaveBeenCalledWith({
        studentId: 'stu-1',
        sessionId: 'sess-1',
        fromDate: futureDay,
        toDate: futureDay,
        reason: 'Con bị sốt',
      }),
    );
    expect(await screen.findByText(/Đã gửi đơn xin nghỉ/)).toBeTruthy();
  });

  it('chọn slot: mở panel, thấy chỗ còn/giáo viên/phòng, đặt đúng creditId+sessionId', async () => {
    wrap(<LeaveMakeupSection sessions={[session]} studentId="stu-1" />);
    fireEvent.click(await screen.findByRole('button', { name: /Chọn slot học bù/ }));

    expect(await screen.findByText('IELTS Foundation A2 · IELTS Foundation')).toBeTruthy();
    expect(screen.getByText(/Còn 3 chỗ/)).toBeTruthy();
    expect(screen.getByText(/Cô Lan/)).toBeTruthy();
    expect(screen.getByText(/P\.201/)).toBeTruthy();
    expect(ep.makeupSlots).toHaveBeenCalledWith('credit-1', 14);

    fireEvent.click(screen.getByRole('button', { name: /Đặt buổi này/ }));
    await waitFor(() =>
      expect(ep.bookMakeup).toHaveBeenCalledWith({ creditId: 'credit-1', sessionId: 'slot-1' }),
    );
    expect(await screen.findByText(/Đã đặt slot học bù thành công/)).toBeTruthy();
  });

  it('không có buổi sắp tới: xin nghỉ theo khoảng ngày', async () => {
    wrap(<LeaveMakeupSection sessions={[]} studentId="stu-1" />);
    expect(await screen.findByText(/chưa có buổi học sắp tới/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: futureDay } });
    fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Gia đình đi xa' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi đơn xin nghỉ/ }));

    await waitFor(() =>
      expect(ep.parentLeaveRequest).toHaveBeenCalledWith({
        studentId: 'stu-1',
        sessionId: undefined,
        fromDate: futureDay,
        toDate: futureDay,
        reason: 'Gia đình đi xa',
      }),
    );
  });
});
