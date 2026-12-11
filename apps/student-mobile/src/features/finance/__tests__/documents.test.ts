import {
  buildReceiptShareText,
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
} from '../documents';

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
  });

  it('parseReceiptDocument: đủ trường contract, thiếu field không vỡ', () => {
    const doc = parseReceiptDocument({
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
    });
    expect(doc).toMatchObject({
      amount: 4500000,
      amountInWords: 'Bốn triệu năm trăm nghìn đồng',
      parentName: '',
      transactionRef: 'FT2612',
      note: '',
    });
    expect(parseReceiptDocument(null).amount).toBeNull();
  });

  it('buildReceiptShareText: chỉ dòng có giá trị, đủ mã/số tiền bằng chữ', () => {
    const doc = parseReceiptDocument({
      receiptCode: 'BL-002',
      amount: 4500000,
      amountInWords: 'Bốn triệu năm trăm nghìn đồng',
      studentName: 'Nguyễn Văn An',
      method: 'VietQR',
      transactionRef: 'FT2612',
    });
    const text = buildReceiptShareText(
      doc,
      {
        title: 'Biên lai',
        code: 'Chi tiết biên lai',
        issuedAt: 'Ngày phát hành',
        student: 'Học viên',
        parent: 'Phụ huynh',
        invoice: 'Hóa đơn',
        paymentCode: 'Mã thanh toán',
        amount: 'Số tiền',
        amountInWords: 'Số tiền bằng chữ',
        method: 'Phương thức',
        transactionRef: 'Mã giao dịch',
        center: 'Trung tâm',
        branch: 'Chi nhánh',
        note: 'Ghi chú',
      },
      { amount: '4.500.000 ₫', issuedAt: '', method: 'VietQR' },
    );
    expect(text).toContain('Biên lai');
    expect(text).toContain('Học viên: Nguyễn Văn An');
    expect(text).toContain('Số tiền bằng chữ: Bốn triệu năm trăm nghìn đồng');
    expect(text).toContain('Mã giao dịch: FT2612');
    expect(text).not.toContain('Phụ huynh');
  });

  it('parseStudentRequests: chuẩn hóa enum, bỏ bản ghi rỗng', () => {
    const items = parseStudentRequests({
      totalCount: 1,
      items: [
        {
          id: 'q1',
          type: 'transfer',
          status: 'pending',
          reason: 'Muốn học buổi tối',
          fromClassName: 'Kids 1',
          toClassName: 'Kids 2',
          creationTime: '2026-12-10T00:00:00Z',
        },
        {},
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: 'Transfer', status: 'Pending', toClassName: 'Kids 2' });
    expect(parseStudentRequests(undefined)).toEqual([]);
  });

  it('isPortalUnavailable: 403/404 hoặc kind forbidden/notFound', () => {
    expect(isPortalUnavailable({ status: 403 })).toBe(true);
    expect(isPortalUnavailable({ status: 404 })).toBe(true);
    expect(isPortalUnavailable({ kind: 'forbidden' })).toBe(true);
    expect(isPortalUnavailable({ kind: 'notFound' })).toBe(true);
    expect(isPortalUnavailable({ status: 500, kind: 'server' })).toBe(false);
    expect(isPortalUnavailable(null)).toBe(false);
  });

  it('extractClassOptions + paymentMethodKey', () => {
    expect(
      extractClassOptions({ sessions: [{ classId: 'c1', className: 'Kids 1' }, { classId: 'c1', className: 'Kids 1' }] }),
    ).toEqual([{ id: 'c1', name: 'Kids 1' }]);
    expect(paymentMethodKey('VietQR')).toBe('methodVietQr');
    expect(paymentMethodKey('BankTransfer')).toBe('methodBankTransfer');
    expect(paymentMethodKey('Lạ')).toBeNull();
  });
});

describe('validate + payload yêu cầu (B4)', () => {
  it('hoàn phí hợp lệ → payload đúng contract', () => {
    expect(parseAmountInput('4.500.000')).toBe(4500000);
    expect(validateStudentRequest(baseForm, { hasClassOptions: false })).toEqual([]);
    expect(buildStudentRequestPayload(baseForm)).toEqual({
      type: 'Refund',
      reason: 'Gia đình chuyển nhà xa trung tâm',
      invoiceId: 'inv-1',
      requestedAmount: 4500000,
    });
  });

  it('bảo lưu ngày sai thứ tự + chuyển lớp trùng lớp bị chặn', () => {
    expect(
      validateStudentRequest(
        { ...baseForm, type: 'Reserve', effectiveDate: '2026-12-20', resumeDate: '2026-12-01' },
        { hasClassOptions: true },
      ),
    ).toEqual(['resumeAfter']);
    expect(
      validateStudentRequest(
        { ...baseForm, type: 'Reserve', effectiveDate: '20/12/2026', resumeDate: '' },
        { hasClassOptions: true },
      ),
    ).toEqual(['dates']);
    expect(
      validateStudentRequest(
        { ...baseForm, type: 'Transfer', fromClassId: 'c1', toClassId: 'c1' },
        { hasClassOptions: true },
      ),
    ).toEqual(['sameClass']);
    expect(
      validateStudentRequest({ ...baseForm, reason: 'x', requestedAmount: 'abc' }, { hasClassOptions: false }),
    ).toEqual(['reason', 'amount']);
    // Khớp backend: hoàn phí bắt buộc hóa đơn + tiền <= đã thu; chuyển lớp cần cả 2 lớp.
    expect(
      validateStudentRequest({ ...baseForm, invoiceId: '', requestedAmount: '' }, { hasClassOptions: false }),
    ).toEqual(['invoice', 'amount']);
    expect(
      validateStudentRequest(baseForm, { hasClassOptions: false, invoicePaidAmount: 4000000 }),
    ).toEqual(['amountExceeds']);
    expect(
      validateStudentRequest(
        { ...baseForm, type: 'Transfer', fromClassId: '', toClassId: '' },
        { hasClassOptions: false },
      ),
    ).toEqual(['fromClass', 'transferClass']);
    expect(
      parseClassList({
        items: [
          { id: 'c2', name: 'IELTS 6.5', status: 'Active' },
          { id: 'c1', name: 'Kids 1', status: 'Closed' },
        ],
      }),
    ).toEqual([{ id: 'c2', name: 'IELTS 6.5' }]);
  });
});
