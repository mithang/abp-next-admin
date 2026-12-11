'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, Copy, QrCode, Receipt, ScanLine, Wallet } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import QRCode from 'react-qr-code';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { RenewalsSection } from '@/features/renewals';
import { ReceiptsSection, StudentRequestsSection } from '@/features/receipts-requests';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, idOf, num, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { formatDate, formatMoney } from '@/lib/utils';

function invoiceStatusBadge(status: string | undefined, t: ReturnType<typeof useTranslations>) {
  const normalized = (status ?? '').toLowerCase();
  if (normalized.includes('paid') && !normalized.includes('unpaid') && !normalized.includes('partial')) {
    return <Badge variant="brand">{t('paid')}</Badge>;
  }
  if (normalized.includes('partial')) return <Badge variant="star">{t('partial')}</Badge>;
  if (normalized.includes('overdue')) return <Badge variant="heart">{t('overdue')}</Badge>;
  if (normalized.includes('unpaid') || normalized.includes('pending') || normalized.includes('open')) {
    return <Badge variant="star">{t('unpaid')}</Badge>;
  }
  return status ? <Badge>{status}</Badge> : null;
}

function isPayable(invoice: ApiRecord): boolean {
  const status = (str(invoice, 'status', 'state') ?? '').toLowerCase();
  const remaining = num(invoice, 'remainingAmount', 'balance', 'amountDue', 'debtAmount');
  if (remaining != null) return remaining > 0;
  return !status.includes('paid') || status.includes('unpaid') || status.includes('partial');
}

function VietQrDialog({
  invoice,
  onClose,
}: {
  invoice: ApiRecord | null;
  onClose: () => void;
}) {
  const t = useTranslations('tuition');
  const tc = useTranslations('common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const amount = invoice
    ? num(invoice, 'remainingAmount', 'balance', 'amountDue', 'totalAmount', 'amount')
    : undefined;

  const vietQr = useQuery({
    queryKey: ['vietqr', invoice ? idOf(invoice) : ''],
    queryFn: () =>
      endpoints.createVietQr({ invoiceId: invoice ? idOf(invoice) : '', amount }),
    enabled: Boolean(invoice),
    retry: false,
  });
  const confirm = useMutation({
    mutationFn: (paymentId: string) => endpoints.confirmPayment(paymentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['debts'] });
    },
  });

  const data = asRecord(vietQr.data);
  const qrPayload = str(data, 'qrPayload', 'qrCode', 'payload', 'qrContent');
  const bank = str(data, 'bankName', 'bank', 'bankCode');
  const accountNumber = str(data, 'accountNumber', 'bankAccount', 'accountNo');
  const accountName = str(data, 'accountName', 'beneficiaryName');
  const transferContent = str(data, 'transferContent', 'content', 'description', 'note');
  const paymentId = str(data, 'paymentId', 'id');
  const qrAmount = num(data, 'amount') ?? amount;

  const copyContent = async () => {
    if (!transferContent) return;
    try {
      await navigator.clipboard.writeText(transferContent);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog open={Boolean(invoice)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={tc('close')}>
        <DialogTitle>{t('qrTitle')}</DialogTitle>
        <DialogDescription>{t('qrDesc')}</DialogDescription>

        {vietQr.isPending ? (
          <LoadingState rows={1} />
        ) : vietQr.isError ? (
          <ErrorState error={vietQr.error} onRetry={() => void vietQr.refetch()} />
        ) : (
          <div className="mt-5 grid justify-items-center gap-4">
            {qrPayload ? (
              <div className="grid justify-items-center gap-2">
                <div className="rounded-[1.75rem] bg-white p-4 shadow-[0_18px_44px_rgb(0_0_0/0.45)] ring-4 ring-brand-400/40" role="img" aria-label={t('qrTitle')}>
                  <QRCode value={qrPayload} size={220} />
                </div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-ink-300">
                  <ScanLine className="size-4 text-brand-300" aria-hidden /> {t('scanQr')}
                </p>
              </div>
            ) : null}
            <dl className="grid w-full gap-2 text-sm">
              {qrAmount != null ? (
                <div className="flex justify-between gap-3">
                  <dt className="font-semibold text-ink-400">{tc('amount')}</dt>
                  <dd className="font-extrabold text-brand-300">
                    {formatMoney(qrAmount, locale)}
                  </dd>
                </div>
              ) : null}
              {bank ? (
                <div className="flex justify-between gap-3">
                  <dt className="font-semibold text-ink-400">{t('bank')}</dt>
                  <dd className="font-bold">{bank}</dd>
                </div>
              ) : null}
              {accountNumber ? (
                <div className="flex justify-between gap-3">
                  <dt className="font-semibold text-ink-400">{t('accountNumber')}</dt>
                  <dd className="font-bold">{accountNumber}</dd>
                </div>
              ) : null}
              {accountName ? (
                <div className="flex justify-between gap-3">
                  <dt className="font-semibold text-ink-400">{t('accountName')}</dt>
                  <dd className="font-bold">{accountName}</dd>
                </div>
              ) : null}
              {transferContent ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-semibold text-ink-400">{t('transferContent')}</dt>
                  <dd className="flex items-center gap-2 font-bold">
                    {transferContent}
                    <button
                      type="button"
                      onClick={() => void copyContent()}
                      aria-label={tc('copy')}
                      className="rounded-full bg-night-800 p-1.5 text-ink-300 hover:text-ink-100"
                    >
                      <Copy className="size-4" aria-hidden />
                    </button>
                    {copied ? <span className="text-xs text-brand-300">{tc('copied')}</span> : null}
                  </dd>
                </div>
              ) : null}
            </dl>

            {confirm.isSuccess ? (
              <p role="status" className="flex items-center gap-2 font-bold text-brand-300">
                <CheckCircle2 className="size-5" aria-hidden /> {t('confirmNote')}
              </p>
            ) : (
              <>
                <Button
                  size="lg"
                  className="w-full"
                  disabled={!paymentId || confirm.isPending}
                  onClick={() => paymentId && confirm.mutate(paymentId)}
                >
                  <CheckCircle2 aria-hidden /> {t('confirmPaid')}
                </Button>
                <p className="text-center text-xs text-ink-400">{t('confirmNote')}</p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Học phí/công nợ + thanh toán VietQR (invoices, debts, payments/vietqr). */
export function TuitionFeature() {
  const t = useTranslations('tuition');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [payingInvoice, setPayingInvoice] = useState<ApiRecord | null>(null);

  const invoices = useQuery({ queryKey: ['invoices'], queryFn: endpoints.invoices });
  const debts = useQuery({ queryKey: ['debts'], queryFn: endpoints.debts, retry: false });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Wallet} tone="gold" />;
  if (invoices.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (invoices.isError) {
    return (
      <>
        {header}
        <ErrorState error={invoices.error} onRetry={() => void invoices.refetch()} />
      </>
    );
  }

  const invoiceItems = asList(invoices.data);
  const debtItems = asList(debts.data);
  const debtRecord = asRecord(debts.data);
  const totalDebt =
    num(debtRecord, 'totalDebt', 'totalAmount', 'balance') ??
    debtItems.reduce(
      (sum, item) => sum + (num(item, 'amount', 'remainingAmount', 'balance') ?? 0),
      0,
    );

  return (
    <div className="grid gap-8">
      {header}

      <RenewalsSection invoiceHref="/tuition#invoices-heading" />

      <section aria-labelledby="debts-heading">
        <SectionTitle icon={Wallet} tone="gold" id="debts-heading">
          {t('debtsTitle')}
        </SectionTitle>
        {debtItems.length === 0 && totalDebt === 0 ? (
          <EmptyState message={t('noDebt')} />
        ) : (
          <Card className="relative overflow-hidden border-star-400/40 bg-gradient-to-br from-star-400/20 via-night-900 to-coral-500/10">
            <Mascot variant="gold" mood="think" className="absolute -bottom-5 right-2 hidden size-28 sm:block" />
            <CardContent className="relative grid gap-3 pt-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-star-300">
                {t('totalDebt')}
              </p>
              <p className="text-4xl font-black tracking-tight text-star-300">
                {formatMoney(totalDebt, locale)}
              </p>
              <ul className="grid gap-2">
                {debtItems.map((debt, index) => (
                  <li
                    key={String(debt['id'] ?? index)}
                    className="flex flex-wrap justify-between gap-2 text-sm"
                  >
                    <span className="font-semibold">{titleOf(debt)}</span>
                    <span className="font-bold">
                      {formatMoney(
                        num(debt, 'amount', 'remainingAmount', 'balance'),
                        locale,
                      )}
                      {str(debt, 'dueDate', 'deadline')
                        ? ` · ${t('dueDate')} ${formatDate(str(debt, 'dueDate', 'deadline'), locale)}`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </section>

      <section aria-labelledby="invoices-heading">
        <SectionTitle icon={Receipt} tone="sky" id="invoices-heading">
          {t('invoicesTitle')}
        </SectionTitle>
        {invoiceItems.length === 0 ? (
          <EmptyState message={t('invoicesEmpty')} />
        ) : (
          <ul className="grid gap-3">
            {invoiceItems.map((invoice, index) => {
              const total = num(invoice, 'totalAmount', 'amount', 'fee');
              const remaining = num(invoice, 'remainingAmount', 'balance', 'amountDue');
              const due = str(invoice, 'dueDate', 'deadline');
              return (
                <li key={idOf(invoice) || index}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-4 pt-4">
                      <IconTile icon={Receipt} tone={isPayable(invoice) ? 'gold' : 'mint'} className="size-11" iconClassName="size-5" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-extrabold">
                          {str(invoice, 'code', 'invoiceNumber') ?? titleOf(invoice)}
                        </p>
                        <p className="text-sm text-ink-400">
                          {tc('amount')}: {formatMoney(total, locale)}
                          {remaining != null && remaining !== total
                            ? ` · ${t('debtsTitle')}: ${formatMoney(remaining, locale)}`
                            : ''}
                          {due ? ` · ${t('dueDate')}: ${formatDate(due, locale)}` : ''}
                        </p>
                      </div>
                      {invoiceStatusBadge(str(invoice, 'status', 'state'), t)}
                      {isPayable(invoice) ? (
                        <Button size="lg" variant="star" onClick={() => setPayingInvoice(invoice)}>
                          <QrCode aria-hidden /> {t('payVietQr')}
                        </Button>
                      ) : null}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ReceiptsSection />

      <StudentRequestsSection invoices={invoiceItems} />

      <VietQrDialog invoice={payingInvoice} onClose={() => setPayingInvoice(null)} />
    </div>
  );
}
