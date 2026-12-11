'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileText,
  MessageCircleHeart,
  Printer,
  ReceiptText,
  Undo2,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Label, Textarea } from '@/components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/query-state';
import {
  buildStudentRequestPayload,
  extractClassOptions,
  parseClassList,
  isPortalUnavailable,
  parseReceiptDocument,
  parseReceipts,
  parseStudentRequests,
  paymentMethodKey,
  validateStudentRequest,
  type ReceiptSummary,
  type StudentRequest,
  type StudentRequestFormInput,
  type StudentRequestType,
  type StudentRequestValidationError,
} from '@/features/finance-documents';
import { endpoints } from '@/lib/api/endpoints';
import { idOf, num, str, type ApiRecord } from '@/lib/api/types';
import { cn, formatDate, formatMoney } from '@/lib/utils';

/**
 * B4 — Biên lai + Yêu cầu của tôi trong trang học phí.
 * Biên lai: GET receipts + GET receipts/{id}/document, in/lưu PDF bằng
 * window.print với print CSS chỉ vùng biên lai (globals.css .receipt-print-area).
 * Yêu cầu: GET/POST student-requests/my; 403/404 (backend chưa mở cổng học
 * viên) → ẩn form, hiện thông điệp liên hệ trung tâm, không vỡ trang.
 */

const selectClass =
  'w-full rounded-2xl border-2 border-night-600 bg-night-950/60 px-4 py-3 text-base font-medium text-ink-100 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/20';

function useMethodLabel() {
  const t = useTranslations('documents');
  return (method: string): string => {
    const key = paymentMethodKey(method);
    return key ? t(key) : method;
  };
}

function ReceiptDocumentDialog({
  receipt,
  onClose,
}: {
  receipt: ReceiptSummary | null;
  onClose: () => void;
}) {
  const t = useTranslations('documents');
  const tc = useTranslations('common');
  const locale = useLocale();
  const methodLabel = useMethodLabel();

  const documentQuery = useQuery({
    queryKey: ['receipt-document', receipt?.id ?? ''],
    queryFn: () => endpoints.receiptDocument(receipt?.id ?? ''),
    enabled: Boolean(receipt?.id),
    retry: false,
  });

  const doc = parseReceiptDocument(documentQuery.data, receipt);
  const rows: [string, string][] = [
    [t('issuedAt'), doc.issuedAt ? formatDate(doc.issuedAt, locale, true) : ''],
    [t('student'), doc.studentName],
    [t('parent'), doc.parentName],
    [t('invoice'), doc.invoiceCode],
    [t('paymentCode'), doc.paymentCode],
    [tc('amount'), doc.amount != null ? formatMoney(doc.amount, locale) : ''],
    [t('amountInWords'), doc.amountInWords],
    [t('method'), doc.method ? methodLabel(doc.method) : ''],
    [t('transactionRef'), doc.transactionRef],
    [t('center'), doc.centerName],
    [t('branch'), doc.branchName],
    [t('note'), doc.note],
  ];

  return (
    <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={tc('close')}>
        <DialogTitle>{t('receiptDetail')}</DialogTitle>
        <DialogDescription>{t('receiptsSubtitle')}</DialogDescription>

        {documentQuery.isPending && receipt?.id ? (
          <LoadingState rows={1} />
        ) : (
          <div className="mt-5 grid gap-4">
            {documentQuery.isError ? (
              <p role="alert" className="text-sm font-semibold text-heart-400">
                {tc('errorGeneric')}
              </p>
            ) : null}
            {/* Tờ biên lai giấy trắng — vùng duy nhất được in (print CSS). */}
            <div className="receipt-print-area rounded-3xl bg-white p-6 text-slate-900 shadow-[0_18px_44px_rgb(0_0_0/0.45)]">
              <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-slate-300 pb-4">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-600">
                    {doc.centerName || tc('brand')}
                  </p>
                  <p className="text-2xl font-black tracking-tight">{t('receiptsTitle')}</p>
                  {doc.branchName ? (
                    <p className="text-sm font-semibold text-slate-500">{doc.branchName}</p>
                  ) : null}
                </div>
                {doc.code ? (
                  <p className="rounded-full bg-sky-100 px-3 py-1 text-sm font-black text-sky-700">
                    {doc.code}
                  </p>
                ) : null}
              </div>
              <dl className="grid gap-2.5 pt-4 text-sm">
                {rows
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-slate-500">{label}</dt>
                      <dd className="text-right font-bold">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>
            <Button size="lg" className="w-full" onClick={() => window.print()}>
              <Printer aria-hidden /> {t('printReceipt')}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ReceiptsSection() {
  const t = useTranslations('documents');
  const locale = useLocale();
  const methodLabel = useMethodLabel();
  const [selected, setSelected] = useState<ReceiptSummary | null>(null);

  const receipts = useQuery({
    queryKey: ['receipts'],
    queryFn: endpoints.receipts,
    retry: false,
  });
  const items = parseReceipts(receipts.data);

  return (
    <section aria-labelledby="receipts-heading">
      <SectionTitle icon={ReceiptText} tone="mint" id="receipts-heading">
        {t('receiptsTitle')}
      </SectionTitle>
      <p className="-mt-1 mb-4 max-w-2xl font-medium text-ink-300">{t('receiptsSubtitle')}</p>
      {receipts.isPending ? (
        <LoadingState rows={1} />
      ) : receipts.isError && !isPortalUnavailable(receipts.error) ? (
        <ErrorState error={receipts.error} onRetry={() => void receipts.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState message={t('receiptsEmpty')} />
      ) : (
        <ul className="grid gap-3">
          {items.map((receipt, index) => (
            <li key={receipt.id || receipt.code || index}>
              <Card>
                <CardContent className="flex flex-wrap items-center gap-4 pt-4">
                  <IconTile icon={ReceiptText} tone="mint" className="size-11" iconClassName="size-5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{receipt.code || t('receiptsTitle')}</p>
                    <p className="text-sm text-ink-400">
                      {[
                        receipt.issuedAt ? formatDate(receipt.issuedAt, locale) : '',
                        receipt.method ? methodLabel(receipt.method) : '',
                        receipt.invoiceCode,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  {receipt.amount != null ? (
                    <p className="text-lg font-black text-mint-300">
                      {formatMoney(receipt.amount, locale)}
                    </p>
                  ) : null}
                  <Button
                    size="lg"
                    variant="secondary"
                    disabled={!receipt.id}
                    onClick={() => setSelected(receipt)}
                  >
                    <Eye aria-hidden /> {t('viewReceipt')}
                  </Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <ReceiptDocumentDialog receipt={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

const REQUEST_TYPE_META: Record<
  StudentRequestType,
  { icon: typeof Undo2; labelKey: string }
> = {
  Refund: { icon: Undo2, labelKey: 'typeRefund' },
  Reserve: { icon: CalendarClock, labelKey: 'typeReserve' },
  Transfer: { icon: ArrowLeftRight, labelKey: 'typeTransfer' },
};

function requestTypeLabel(
  type: string,
  t: ReturnType<typeof useTranslations>,
): string {
  const meta = REQUEST_TYPE_META[type as StudentRequestType];
  return meta ? t(meta.labelKey) : type;
}

function requestStatusBadge(
  status: string,
  t: ReturnType<typeof useTranslations>,
) {
  if (status === 'Pending') return <Badge variant="star">{t('statusPending')}</Badge>;
  if (status === 'Approved') return <Badge variant="mint">{t('statusApproved')}</Badge>;
  if (status === 'Rejected') return <Badge variant="heart">{t('statusRejected')}</Badge>;
  if (status === 'Cancelled') return <Badge>{t('statusCancelled')}</Badge>;
  return status ? <Badge>{status}</Badge> : null;
}

function StudentRequestCard({
  item,
  onCancel,
  cancelling,
}: {
  item: StudentRequest;
  onCancel: (item: StudentRequest) => void;
  cancelling: boolean;
}) {
  const t = useTranslations('documents');
  const locale = useLocale();
  const meta = REQUEST_TYPE_META[item.type as StudentRequestType];
  const detailRows: [string, string][] = [
    [t('invoice'), item.invoiceCode],
    [t('fromClass'), item.fromClassName],
    [t('toClass'), item.toClassName],
    [
      t('requestedAmount'),
      item.requestedAmount != null ? formatMoney(item.requestedAmount, locale) : '',
    ],
    [
      t('approvedAmount'),
      item.approvedAmount != null ? formatMoney(item.approvedAmount, locale) : '',
    ],
    [t('effectiveDate'), item.effectiveDate ? formatDate(item.effectiveDate, locale) : ''],
    [t('resumeDate'), item.resumeDate ? formatDate(item.resumeDate, locale) : ''],
    [t('reviewNote'), item.reviewNote],
    [t('executedAt'), item.executedAt ? formatDate(item.executedAt, locale, true) : ''],
    [t('executionNote'), item.executionNote],
    [t('createdAt'), item.creationTime ? formatDate(item.creationTime, locale) : ''],
  ];

  return (
    <Card>
      <CardContent className="grid gap-3 pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <IconTile
            icon={meta?.icon ?? FileText}
            tone="violet"
            className="size-11"
            iconClassName="size-5"
          />
          <p className="flex-1 text-lg font-black">{requestTypeLabel(item.type, t)}</p>
          {requestStatusBadge(item.status, t)}
        </div>
        {item.reason ? <p className="whitespace-pre-line text-ink-300">{item.reason}</p> : null}
        <dl className="grid gap-1.5 text-sm">
          {detailRows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-3">
                <dt className="font-semibold text-ink-400">{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
        </dl>
        {item.status === 'Pending' && item.id ? (
          <Button
            variant="secondary"
            className="justify-self-start"
            disabled={cancelling}
            onClick={() => {
              if (window.confirm(t('cancelRequestConfirm'))) onCancel(item);
            }}
          >
            {t('cancelRequest')}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

const VALIDATION_KEYS: Record<StudentRequestValidationError, string> = {
  reason: 'validationReason',
  invoice: 'validationInvoice',
  amount: 'validationAmount',
  amountExceeds: 'validationAmountExceeds',
  dates: 'validationDates',
  resumeAfter: 'validationResumeAfter',
  fromClass: 'validationFromClass',
  transferClass: 'validationTransferClass',
  sameClass: 'validationSameClass',
};

const EMPTY_FORM: StudentRequestFormInput = {
  type: 'Refund',
  reason: '',
  fromClassId: '',
  toClassId: '',
  invoiceId: '',
  requestedAmount: '',
  effectiveDate: '',
  resumeDate: '',
};

export function StudentRequestsSection({ invoices }: { invoices: ApiRecord[] }) {
  const t = useTranslations('documents');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<StudentRequestFormInput>(EMPTY_FORM);
  const [validation, setValidation] = useState<StudentRequestValidationError[]>([]);
  const [portalUnavailable, setPortalUnavailable] = useState(false);

  const requests = useQuery({
    queryKey: ['student-requests-my'],
    queryFn: endpoints.studentRequestsMy,
    retry: false,
  });
  // Danh sách lớp suy từ lịch tuần; lỗi/rỗng thì form vẫn gửi được kèm lý do.
  const schedule = useQuery({
    queryKey: ['schedule-week-classes'],
    queryFn: endpoints.scheduleWeek,
    retry: false,
    staleTime: 60_000,
  });
  const classOptions = useMemo(() => extractClassOptions(schedule.data), [schedule.data]);
  // Lớp đích lấy từ GET classes (lớp đang mở), không chỉ lớp đang học trong lịch tuần.
  const classes = useQuery({
    queryKey: ['classes-for-transfer'],
    queryFn: endpoints.classes,
    retry: false,
    staleTime: 60_000,
  });
  const toClassOptions = useMemo(() => {
    const all = parseClassList(classes.data);
    return all.length > 0 ? all : classOptions;
  }, [classes.data, classOptions]);

  const create = useMutation({
    mutationFn: (input: StudentRequestFormInput) =>
      endpoints.createStudentRequest(buildStudentRequestPayload(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student-requests-my'] });
      setForm((current) => ({ ...EMPTY_FORM, type: current.type }));
      setValidation([]);
    },
    onError: (error) => {
      if (isPortalUnavailable(error)) setPortalUnavailable(true);
    },
  });

  const cancel = useMutation({
    mutationFn: (item: StudentRequest) => endpoints.cancelStudentRequest(item.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student-requests-my'] });
    },
  });

  const unavailable = portalUnavailable || (requests.isError && isPortalUnavailable(requests.error));
  const items = parseStudentRequests(requests.data);

  const setField = <K extends keyof StudentRequestFormInput>(
    key: K,
    value: StudentRequestFormInput[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const selectedInvoice = invoices.find((invoice) => idOf(invoice) === form.invoiceId);
    const errors = validateStudentRequest(form, {
      hasClassOptions: classOptions.length > 0,
      invoicePaidAmount: selectedInvoice ? (num(selectedInvoice, 'paidAmount') ?? null) : null,
    });
    setValidation(errors);
    if (errors.length === 0) create.mutate(form);
  };

  return (
    <section aria-labelledby="student-requests-heading">
      <SectionTitle icon={FileText} tone="violet" id="student-requests-heading">
        {t('requestsTitle')}
      </SectionTitle>
      <p className="-mt-1 mb-4 max-w-2xl font-medium text-ink-300">{t('requestsSubtitle')}</p>

      {unavailable ? (
        <Card className="relative overflow-hidden border-gem-400/40">
          <Mascot variant="violet" mood="think" className="absolute -bottom-5 right-2 hidden size-28 sm:block" />
          <CardContent className="relative flex items-start gap-3 pt-5 sm:pr-28">
            <MessageCircleHeart className="mt-0.5 size-6 shrink-0 text-gem-300" aria-hidden />
            <p className="font-semibold leading-relaxed text-ink-200">
              {t('contactCenterUnavailable')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5">
          {requests.isPending ? (
            <LoadingState rows={1} />
          ) : requests.isError ? (
            <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState message={t('requestsEmpty')} />
          ) : (
            <div className="grid gap-3">
              {items.map((item, index) => (
                <StudentRequestCard
                  key={item.id || index}
                  item={item}
                  onCancel={(target) => cancel.mutate(target)}
                  cancelling={cancel.isPending}
                />
              ))}
              {cancel.isSuccess ? (
                <p role="status" className="flex items-center gap-2 font-bold text-mint-300">
                  <CheckCircle2 className="size-5" aria-hidden /> {t('cancelSuccess')}
                </p>
              ) : null}
              {cancel.isError ? (
                <p role="alert" className="text-sm font-semibold text-heart-400">
                  {t('cancelError')}
                </p>
              ) : null}
            </div>
          )}

          <Card>
            <CardContent className="grid gap-4 pt-5">
              <p className="text-lg font-black">{t('formTitle')}</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('formTitle')}>
                {(Object.keys(REQUEST_TYPE_META) as StudentRequestType[]).map((type) => {
                  const meta = REQUEST_TYPE_META[type];
                  const active = form.type === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setField('type', type)}
                      className={cn(
                        'flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2.5 font-extrabold transition',
                        active
                          ? 'border-brand-400 bg-brand-500/20 text-brand-300'
                          : 'border-night-600 bg-night-950/60 text-ink-300 hover:border-night-600/80',
                      )}
                    >
                      <meta.icon className="size-5 shrink-0" aria-hidden />
                      {t(meta.labelKey)}
                    </button>
                  );
                })}
              </div>

              <form className="grid gap-4" onSubmit={submit} noValidate>
                {form.type === 'Refund' ? (
                  <>
                    <div>
                      <Label htmlFor="request-invoice">{t('invoiceOptional')}</Label>
                      <select
                        id="request-invoice"
                        value={form.invoiceId}
                        onChange={(event) => setField('invoiceId', event.target.value)}
                        className={selectClass}
                      >
                        <option value="">{t('selectInvoice')}</option>
                        {invoices.map((invoice, index) => (
                          <option key={idOf(invoice) || index} value={idOf(invoice)}>
                            {str(invoice, 'code', 'invoiceNumber') ?? idOf(invoice)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="request-amount">{t('requestedAmount')}</Label>
                      <Input
                        id="request-amount"
                        inputMode="numeric"
                        placeholder={t('requestedAmountPlaceholder')}
                        value={form.requestedAmount}
                        onChange={(event) => setField('requestedAmount', event.target.value)}
                      />
                    </div>
                  </>
                ) : null}

                {form.type !== 'Refund' &&
                (classOptions.length > 0 ||
                  (form.type === 'Transfer' && toClassOptions.length > 0)) ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {classOptions.length > 0 ? (
                    <div>
                      <Label htmlFor="request-from-class">{t('fromClass')}</Label>
                      <select
                        id="request-from-class"
                        value={form.fromClassId}
                        onChange={(event) => setField('fromClassId', event.target.value)}
                        className={selectClass}
                      >
                        <option value="">{t('selectClass')}</option>
                        {classOptions.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    ) : null}
                    {form.type === 'Transfer' && toClassOptions.length > 0 ? (
                      <div>
                        <Label htmlFor="request-to-class">{t('toClass')}</Label>
                        <select
                          id="request-to-class"
                          value={form.toClassId}
                          onChange={(event) => setField('toClassId', event.target.value)}
                          className={selectClass}
                        >
                          <option value="">{t('selectClass')}</option>
                          {toClassOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {form.type === 'Transfer' &&
                !schedule.isPending &&
                !classes.isPending &&
                (classOptions.length === 0 || toClassOptions.length === 0) ? (
                  <p className="text-sm font-medium text-ink-400">{t('classNote')}</p>
                ) : null}

                {form.type !== 'Refund' ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="request-effective-date">{t('effectiveDate')}</Label>
                      <Input
                        id="request-effective-date"
                        type="date"
                        lang={locale}
                        value={form.effectiveDate}
                        onChange={(event) => setField('effectiveDate', event.target.value)}
                      />
                    </div>
                    {form.type === 'Reserve' ? (
                      <div>
                        <Label htmlFor="request-resume-date">{t('resumeDate')}</Label>
                        <Input
                          id="request-resume-date"
                          type="date"
                          lang={locale}
                          value={form.resumeDate}
                          onChange={(event) => setField('resumeDate', event.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <Label htmlFor="request-reason">{t('reason')}</Label>
                  <Textarea
                    id="request-reason"
                    placeholder={t('reasonPlaceholder')}
                    value={form.reason}
                    onChange={(event) => setField('reason', event.target.value)}
                  />
                </div>

                {validation.length > 0 ? (
                  <ul role="alert" className="grid gap-1 text-sm font-semibold text-heart-400">
                    {validation.map((error) => (
                      <li key={error}>{t(VALIDATION_KEYS[error])}</li>
                    ))}
                  </ul>
                ) : null}
                {create.isError && !isPortalUnavailable(create.error) ? (
                  <p role="alert" className="text-sm font-semibold text-heart-400">
                    {t('submitError')}
                  </p>
                ) : null}
                {create.isSuccess ? (
                  <p role="status" className="flex items-center gap-2 font-bold text-mint-300">
                    <CheckCircle2 className="size-5" aria-hidden /> {t('submitSuccess')}
                  </p>
                ) : null}

                <Button type="submit" size="lg" className="justify-self-start" disabled={create.isPending}>
                  {t('submitRequest')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
