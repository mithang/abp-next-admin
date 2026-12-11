import { bucketFromDays, invoiceStatusKey, parseRenewals } from '../renewals';

describe('parseRenewals (GET renewals/my)', () => {
  it('đọc items, giữ field gia hạn và sắp xếp quá hạn lên trước', () => {
    const items = parseRenewals({
      items: [
        {
          id: 'm1',
          sourceType: 'membership',
          studentName: 'An',
          planName: 'Premium 12 tháng',
          endDate: '2026-12-20T00:00:00Z',
          daysRemaining: 9,
          remainingSessions: null,
          bucket: 'd14',
          suggestedAmount: 1990000,
          hasRenewalInvoice: false,
          renewalInvoiceCode: null,
          renewalInvoiceStatus: null,
        },
        {
          id: 'c1',
          sourceType: 'class',
          studentName: 'An',
          className: 'IELTS 6.5 - A1',
          courseName: 'IELTS Foundation',
          endDate: '2026-12-09T00:00:00Z',
          daysRemaining: -2,
          remainingSessions: 0,
          bucket: 'overdue',
          suggestedAmount: 4500000,
          hasRenewalInvoice: true,
          renewalInvoiceCode: 'HD-2026-001',
          renewalInvoiceStatus: 'Unpaid',
        },
      ],
    });
    expect(items.map((i) => i.id)).toEqual(['c1', 'm1']);
    expect(items[0]).toMatchObject({
      sourceType: 'class',
      remainingSessions: 0,
      hasRenewalInvoice: true,
      renewalInvoiceCode: 'HD-2026-001',
    });
    expect(items[1].remainingSessions).toBeNull();
    expect(items[1].renewalInvoiceCode).toBe('');
  });

  it('rỗng/lỗi shape → mảng rỗng để UI ẩn lặng', () => {
    expect(parseRenewals(null)).toEqual([]);
    expect(parseRenewals({ items: [] })).toEqual([]);
    expect(parseRenewals({ items: [{}] })).toEqual([]);
    expect(parseRenewals(undefined)).toEqual([]);
  });

  it('bucket thiếu/lạ thì suy từ daysRemaining; có mã hóa đơn coi như đã có hóa đơn', () => {
    const [item] = parseRenewals({
      items: [{ id: 'x', className: 'Kids 1', daysRemaining: 5, renewalInvoiceCode: 'HD-9' }],
    });
    expect(item.bucket).toBe('d7');
    expect(item.hasRenewalInvoice).toBe(true);
    expect(bucketFromDays(-1)).toBe('overdue');
    expect(bucketFromDays(30)).toBe('d30');
    expect(bucketFromDays(null)).toBe('d30');
  });
});

describe('invoiceStatusKey', () => {
  it('map trạng thái enum backend sang i18n, lạ thì null', () => {
    expect(invoiceStatusKey('Unpaid')).toBe('renewal.statusUnpaid');
    expect(invoiceStatusKey('PartiallyPaid')).toBe('renewal.statusPartial');
    expect(invoiceStatusKey('Paid')).toBe('renewal.statusPaid');
    expect(invoiceStatusKey('Overdue')).toBe('renewal.statusOverdue');
    expect(invoiceStatusKey('SomethingElse')).toBeNull();
    expect(invoiceStatusKey('')).toBeNull();
  });
});
