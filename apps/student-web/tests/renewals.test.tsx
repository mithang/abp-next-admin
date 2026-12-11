import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import { RenewalCard, RenewalsSection, sortRenewals } from '@/features/renewals';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: { renewalsMy: vi.fn() },
}));

// next-intl navigation kéo theo next/navigation (không chạy trong jsdom) —
// thay bằng thẻ a thường, vẫn kiểm được href đích.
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

const renewalsMy = vi.mocked(endpoints.renewalsMy);

function wrap(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="vi" messages={viMessages}>
        {ui}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

const classItem = {
  id: 'r1',
  sourceType: 'class',
  studentName: 'Nguyễn Văn An',
  className: 'IELTS Foundation A1',
  courseName: 'IELTS Foundation',
  endDate: '2026-12-20T00:00:00Z',
  daysRemaining: 5,
  remainingSessions: 2,
  bucket: 'd7',
  suggestedAmount: 4500000,
  hasRenewalInvoice: true,
  renewalInvoiceCode: 'HD-GH-001',
  renewalInvoiceStatus: 'Unpaid',
};

describe('Renewals (B1)', () => {
  it('sortRenewals: quá hạn trước, rồi theo ngày còn lại', () => {
    const sorted = sortRenewals([
      { id: 'a', bucket: 'd30', daysRemaining: 20 },
      { id: 'b', bucket: 'overdue', daysRemaining: -3 },
      { id: 'c', bucket: 'd7', daysRemaining: 6 },
      { id: 'd', bucket: 'd7', daysRemaining: 2 },
    ]);
    expect(sorted.map((item) => item['id'])).toEqual(['b', 'd', 'c', 'a']);
  });

  it('thẻ lớp đã có hóa đơn: badge ngày/buổi, tiền VND, mã + trạng thái, CTA VietQR', () => {
    wrap(<RenewalCard item={classItem} />);
    expect(screen.getByText('IELTS Foundation A1')).toBeTruthy();
    expect(screen.getByText(/Còn 5 ngày/)).toBeTruthy();
    expect(screen.getByText(/Còn 2 buổi/)).toBeTruthy();
    expect(screen.getByText(/4\.500\.000/)).toBeTruthy();
    expect(screen.getByText(/HD-GH-001/)).toBeTruthy();
    expect(screen.getByText(/Chưa thanh toán/)).toBeTruthy();
    const cta = screen.getByRole('link', { name: /Thanh toán VietQR ngay/ });
    expect(cta.getAttribute('href')).toContain('/tuition');
  });

  it('thẻ gói chưa có hóa đơn: CTA liên hệ trung tâm', () => {
    wrap(
      <RenewalCard
        item={{
          id: 'r2',
          sourceType: 'membership',
          studentName: 'Trần Thị Bình',
          planName: 'Gói Gia đình 12 tháng',
          endDate: '2027-01-05T00:00:00Z',
          daysRemaining: 25,
          remainingSessions: null,
          bucket: 'd30',
          suggestedAmount: 990000,
          hasRenewalInvoice: false,
          renewalInvoiceCode: null,
          renewalInvoiceStatus: null,
        }}
      />,
    );
    expect(screen.getByText('Gói Gia đình 12 tháng')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Liên hệ trung tâm để gia hạn/ })).toBeTruthy();
  });

  it('section rỗng thì ẩn lặng (không banner rỗng)', async () => {
    renewalsMy.mockResolvedValueOnce({ items: [] });
    const { container } = wrap(<RenewalsSection />);
    await waitFor(() => expect(renewalsMy).toHaveBeenCalled());
    await waitFor(() => expect(container.textContent).toBe(''));
  });

  it('section lỗi/404 (backend cũ) thì ẩn lặng, không vỡ trang', async () => {
    renewalsMy.mockRejectedValueOnce(Object.assign(new Error('Not Found'), { status: 404 }));
    const { container } = wrap(<RenewalsSection variant="compact" />);
    await waitFor(() => expect(renewalsMy).toHaveBeenCalled());
    await waitFor(() => expect(container.textContent).toBe(''));
  });
});
