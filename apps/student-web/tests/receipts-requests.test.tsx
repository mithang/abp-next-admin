import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import viMessages from '@/messages/vi.json';
import {
  buildStudentRequestPayload,
  extractClassOptions,
  isPortalUnavailable,
  parseAmountInput,
  parseClassList,
  parseReceiptDocument,
  parseReceipts,
  parseStudentRequests,
  paymentMethodKey,
  validateStudentRequest,
  type StudentRequestFormInput,
} from '@/features/finance-documents';
import { ReceiptsSection, StudentRequestsSection } from '@/features/receipts-requests';
import { endpoints } from '@/lib/api/endpoints';

vi.mock('@/lib/api/endpoints', () => ({
  endpoints: {
    receipts: vi.fn(),
    receiptDocument: vi.fn(),
    studentRequestsMy: vi.fn(),
    createStudentRequest: vi.fn(),
    scheduleWeek: vi.fn(),
    classes: vi.fn(),
  },
}));

const mocked = vi.mocked(endpoints);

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

const baseForm: StudentRequestFormInput = {
  type: 'Refund',
  reason: 'Gia đình chuyển nhà xa trung tâm',
  fromClassId: '',
  toClassId: '',
  invoiceId: 'inv-1',
  requestedAmount: '4.500.000',
  effectiveDate: '',
  resumeDate: '',
};

describe('parse biên lai / yêu cầu (B4)', () => {
  it('parseReceipts: sắp mới nhất trước, bỏ bản ghi rỗng, null không vỡ', () => {
    const items = parseReceipts({
      totalCount: 3,
      items: [
        { id: 'r1', receiptCode: 'BL-001', amount: 1000000, issuedAt: '2026-11-01T00:00:00Z', method: 'Cash' },
        { receiptId: 'r2', code: 'BL-002', amount: '4500000', issuedAt: '2026-12-01T00:00:00Z', method: 'VietQR', invoiceCode: 'HD-9' },
        { id: null, amount: null },
      ],
    });
    expect(items.map((item) => item.id)).toEqual(['r2', 'r1']);
    expect(items[0]).toMatchObject({ code: 'BL-002', amount: 4500000, invoiceCode: 'HD-9' });
    expect(parseReceipts(null)).toEqual([]);
    expect(parseReceipts({ items: 'x' })).toEqual([]);
  });

  it('parseReceiptDocument: đủ trường contract, thiếu thì lấy fallback danh sách', () => {
    const doc = parseReceiptDocument(
      {
        receiptId: 'r2',
        receiptCode: 'BL-002',
        issuedAt: '2026-12-01T08:30:00Z',
        amount: 4500000,
        amountInWords: 'Bốn triệu năm trăm nghìn đồng',
        studentName: 'Nguyễn Văn An',
        parentName: null,
        invoiceCode: 'HD-9',
        paymentCode: 'PAY-9',
        method: 'VietQR',
        transactionRef: 'FT2612',
        centerName: 'English Center',
        branchName: 'Cơ sở 1',
        note: null,
      },
      { id: 'r2', code: 'BL-002', amount: 1, issuedAt: '', method: 'Cash', invoiceCode: '' },
    );
    expect(doc).toMatchObject({
      amount: 4500000,
      amountInWords: 'Bốn triệu năm trăm nghìn đồng',
      studentName: 'Nguyễn Văn An',
      parentName: '',
      transactionRef: 'FT2612',
      note: '',
    });
    expect(parseReceiptDocument(null, null).amount).toBeNull();
  });

  it('parseStudentRequests: chuẩn hóa enum, giữ trạng thái duyệt/thực hiện', () => {
    const items = parseStudentRequests({
      totalCount: 1,
      items: [
        {
          id: 'q1',
          type: 'reserve',
          status: 'approved',
          reason: 'Nghỉ hè',
          fromClassName: 'Kids 1',
          requestedAmount: null,
          approvedAmount: null,
          effectiveDate: '2026-12-20',
          resumeDate: '2027-01-20',
          reviewNote: 'Đã duyệt',
          executedAt: null,
          creationTime: '2026-12-10T00:00:00Z',
        },
        {},
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: 'Reserve', status: 'Approved', fromClassName: 'Kids 1' });
    expect(parseStudentRequests(undefined)).toEqual([]);
  });

  it('isPortalUnavailable chỉ 403/404', () => {
    expect(isPortalUnavailable({ status: 403 })).toBe(true);
    expect(isPortalUnavailable({ status: 404 })).toBe(true);
    expect(isPortalUnavailable({ status: 500 })).toBe(false);
    expect(isPortalUnavailable(new Error('x'))).toBe(false);
    expect(isPortalUnavailable(null)).toBe(false);
  });

  it('extractClassOptions: lấy lớp duy nhất từ lịch tuần lồng nhau', () => {
    expect(
      extractClassOptions({
        days: [
          { sessions: [{ classId: 'c2', className: 'IELTS A' }, { classId: 'c1', className: 'Kids 1' }] },
          { sessions: [{ classId: 'c2', className: 'IELTS A' }, { className: 'Thiếu id' }] },
        ],
      }),
    ).toEqual([
      { id: 'c2', name: 'IELTS A' },
      { id: 'c1', name: 'Kids 1' },
    ]);
    expect(extractClassOptions(null)).toEqual([]);
  });

  it('paymentMethodKey map phương thức, lạ thì null', () => {
    expect(paymentMethodKey('VietQR')).toBe('methodVietQr');
    expect(paymentMethodKey('BankTransfer')).toBe('methodBankTransfer');
    expect(paymentMethodKey('Cash')).toBe('methodCash');
    expect(paymentMethodKey('Something')).toBeNull();
    expect(paymentMethodKey('')).toBeNull();
  });
});

describe('validate + payload yêu cầu (B4)', () => {
  it('parseAmountInput hiểu dấu phân cách nghìn', () => {
    expect(parseAmountInput('4.500.000')).toBe(4500000);
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('abc')).toBeNaN();
  });

  it('hoàn phí hợp lệ → payload chỉ gồm field liên quan', () => {
    expect(validateStudentRequest(baseForm, { hasClassOptions: false })).toEqual([]);
    expect(buildStudentRequestPayload(baseForm)).toEqual({
      type: 'Refund',
      reason: 'Gia đình chuyển nhà xa trung tâm',
      invoiceId: 'inv-1',
      requestedAmount: 4500000,
    });
  });

  it('hoàn phí thiếu hóa đơn/số tiền hoặc vượt đã thu bị chặn (khớp backend)', () => {
    expect(
      validateStudentRequest({ ...baseForm, invoiceId: '', requestedAmount: '' }, { hasClassOptions: false }),
    ).toEqual(['invoice', 'amount']);
    expect(
      validateStudentRequest(baseForm, { hasClassOptions: false, invoicePaidAmount: 4000000 }),
    ).toEqual(['amountExceeds']);
    expect(
      validateStudentRequest(baseForm, { hasClassOptions: false, invoicePaidAmount: 4500000 }),
    ).toEqual([]);
  });

  it('parseClassList: chỉ lớp Active cho lớp đích chuyển lớp', () => {
    expect(
      parseClassList({
        items: [
          { id: 'c2', name: 'IELTS 6.5', code: 'LOP-2', status: 'Active' },
          { id: 'c1', name: 'Kids 1', code: 'LOP-1', status: 'Closed' },
          { id: 'c3', code: 'LOP-3', status: '' },
        ],
      }),
    ).toEqual([
      { id: 'c2', name: 'IELTS 6.5' },
      { id: 'c3', name: 'LOP-3' },
    ]);
  });

  it('lý do ngắn + tiền sai bị chặn', () => {
    expect(
      validateStudentRequest(
        { ...baseForm, reason: 'x', requestedAmount: '-5' },
        { hasClassOptions: false },
      ),
    ).toEqual(['reason', 'amount']);
  });

  it('bảo lưu: ngày học lại phải sau ngày hiệu lực', () => {
    const form: StudentRequestFormInput = {
      ...baseForm,
      type: 'Reserve',
      invoiceId: '',
      requestedAmount: '',
      fromClassId: 'c1',
      effectiveDate: '2026-12-20',
      resumeDate: '2026-12-20',
    };
    expect(validateStudentRequest(form, { hasClassOptions: true })).toEqual(['resumeAfter']);
    expect(buildStudentRequestPayload({ ...form, resumeDate: '2027-01-20' })).toEqual({
      type: 'Reserve',
      reason: form.reason,
      fromClassId: 'c1',
      effectiveDate: '2026-12-20',
      resumeDate: '2027-01-20',
    });
  });

  it('chuyển lớp: bắt chọn lớp đích khi có danh sách, không trùng lớp hiện tại', () => {
    const form: StudentRequestFormInput = {
      ...baseForm,
      type: 'Transfer',
      fromClassId: 'c1',
      toClassId: '',
    };
    expect(validateStudentRequest(form, { hasClassOptions: true })).toEqual(['transferClass']);
    expect(
      validateStudentRequest({ ...form, toClassId: 'c1' }, { hasClassOptions: true }),
    ).toEqual(['sameClass']);
    // Backend bắt buộc lớp nguồn + lớp đích: thiếu danh sách lớp thì chặn gửi.
    expect(validateStudentRequest(form, { hasClassOptions: false })).toEqual(['transferClass']);
    expect(
      validateStudentRequest({ ...form, fromClassId: '', toClassId: 'c2' }, { hasClassOptions: false }),
    ).toEqual(['fromClass']);
  });
});

describe('UI biên lai / yêu cầu (B4)', () => {
  it('danh sách biên lai + mở chi tiết có số tiền bằng chữ và nút in', async () => {
    mocked.receipts.mockResolvedValueOnce({
      items: [
        { id: 'r1', receiptCode: 'BL-001', amount: 4500000, issuedAt: '2026-12-01T00:00:00Z', method: 'VietQR', invoiceCode: 'HD-9' },
      ],
    });
    mocked.receiptDocument.mockResolvedValueOnce({
      receiptId: 'r1',
      receiptCode: 'BL-001',
      issuedAt: '2026-12-01T08:30:00Z',
      amount: 4500000,
      amountInWords: 'Bốn triệu năm trăm nghìn đồng',
      studentName: 'Nguyễn Văn An',
      invoiceCode: 'HD-9',
      method: 'VietQR',
      transactionRef: 'FT2612',
      centerName: 'English Center',
    });
    wrap(<ReceiptsSection />);
    expect(await screen.findByText('BL-001')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Xem biên lai/ }));
    expect(await screen.findByText('Bốn triệu năm trăm nghìn đồng')).toBeTruthy();
    expect(screen.getByText('FT2612')).toBeTruthy();
    expect(screen.getByRole('button', { name: /In \/ lưu PDF/ })).toBeTruthy();
    expect(mocked.receiptDocument).toHaveBeenCalledWith('r1');
  });

  it('student-requests/my 403 → ẩn form, hiện liên hệ trung tâm, không vỡ', async () => {
    mocked.studentRequestsMy.mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    mocked.scheduleWeek.mockResolvedValueOnce({ items: [] });
    mocked.classes.mockResolvedValueOnce({ items: [] });
    wrap(<StudentRequestsSection invoices={[]} />);
    expect(await screen.findByText(/liên hệ trung tâm/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Gửi yêu cầu' })).toBeNull();
  });

  it('gửi yêu cầu hoàn phí hợp lệ gọi POST /my đúng payload', async () => {
    mocked.studentRequestsMy.mockResolvedValue({ items: [] });
    mocked.scheduleWeek.mockResolvedValueOnce({ items: [] });
    mocked.classes.mockResolvedValueOnce({ items: [] });
    mocked.createStudentRequest.mockResolvedValueOnce({ id: 'q1' });
    wrap(
      <StudentRequestsSection
        invoices={[{ id: 'inv-1', code: 'HD-9', paidAmount: 4500000 }]}
      />,
    );
    expect(await screen.findByText(/chưa gửi yêu cầu nào/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Hóa đơn đã thanh toán/), {
      target: { value: 'inv-1' },
    });
    fireEvent.change(screen.getByLabelText(/Số tiền đề nghị hoàn/), {
      target: { value: '4.500.000' },
    });
    fireEvent.change(screen.getByLabelText(/Lý do/), {
      target: { value: 'Gia đình chuyển nhà xa trung tâm' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
    await waitFor(() => expect(mocked.createStudentRequest).toHaveBeenCalled());
    expect(mocked.createStudentRequest).toHaveBeenCalledWith({
      type: 'Refund',
      reason: 'Gia đình chuyển nhà xa trung tâm',
      invoiceId: 'inv-1',
      requestedAmount: 4500000,
    });
    expect(await screen.findByText(/Đã gửi yêu cầu/)).toBeTruthy();
  });
});
