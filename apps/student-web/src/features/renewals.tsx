'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Crown,
  GraduationCap,
  MessageCircleHeart,
  QrCode,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { endpoints } from '@/lib/api/endpoints';
import { asList, bool, idOf, num, str, type ApiRecord } from '@/lib/api/types';
import { cn, formatDate, formatMoney } from '@/lib/utils';

/**
 * Nhắc tái đăng ký / gia hạn (B1) — GET renewals/my.
 * Hiển thị ở trang phụ huynh + học phí (đầy đủ) và banner gọn ở dashboard.
 * Rỗng / đang tải / lỗi (kể cả backend cũ chưa có endpoint → 404) thì ẩn
 * lặng: không banner rỗng, không vỡ trang chính.
 */

type Bucket = 'overdue' | 'd7' | 'd14' | 'd30';

const BUCKET_ORDER: Record<string, number> = { overdue: 0, d7: 1, d14: 2, d30: 3 };

/** Khẩn cấp nhất lên trước: bucket rồi số ngày còn lại. Không sửa mảng gốc. */
export function sortRenewals(items: ApiRecord[]): ApiRecord[] {
  return [...items].sort((a, b) => {
    const bucketDiff =
      (BUCKET_ORDER[str(a, 'bucket') ?? ''] ?? 4) - (BUCKET_ORDER[str(b, 'bucket') ?? ''] ?? 4);
    if (bucketDiff !== 0) return bucketDiff;
    return (num(a, 'daysRemaining') ?? Number.MAX_SAFE_INTEGER) -
      (num(b, 'daysRemaining') ?? Number.MAX_SAFE_INTEGER);
  });
}

function bucketOf(item: ApiRecord): Bucket | undefined {
  const bucket = str(item, 'bucket');
  return bucket === 'overdue' || bucket === 'd7' || bucket === 'd14' || bucket === 'd30'
    ? bucket
    : undefined;
}

const BUCKET_STYLE: Record<
  Bucket,
  { card: string; badge: 'heart' | 'coral' | 'star' | 'brand'; tone: 'rose' | 'coral' | 'gold' | 'sky' }
> = {
  overdue: {
    card: 'border-heart-400/50 bg-gradient-to-br from-heart-500/20 via-night-900 to-coral-500/10',
    badge: 'heart',
    tone: 'rose',
  },
  d7: {
    card: 'border-coral-400/50 bg-gradient-to-br from-coral-500/20 via-night-900 to-star-400/10',
    badge: 'coral',
    tone: 'coral',
  },
  d14: {
    card: 'border-star-400/45 bg-gradient-to-br from-star-400/15 via-night-900 to-coral-500/10',
    badge: 'star',
    tone: 'gold',
  },
  d30: {
    card: 'border-brand-400/40 bg-gradient-to-br from-brand-500/15 via-night-900 to-gem-500/10',
    badge: 'brand',
    tone: 'sky',
  },
};

function invoiceStatusLabel(
  status: string | undefined,
  t: ReturnType<typeof useTranslations>,
): string | undefined {
  if (!status) return undefined;
  const normalized = status.toLowerCase();
  if (normalized.includes('cancel')) return t('statusCancelled');
  if (normalized.includes('partial')) return t('statusPartial');
  if (normalized.includes('overdue')) return t('statusOverdue');
  if (normalized.includes('paid') && !normalized.includes('unpaid')) return t('statusPaid');
  if (
    normalized.includes('unpaid') ||
    normalized.includes('pending') ||
    normalized.includes('open')
  ) {
    return t('statusUnpaid');
  }
  if (normalized.includes('draft')) return t('statusDraft');
  return status;
}

export function RenewalCard({
  item,
  invoiceHref = '/tuition',
}: {
  item: ApiRecord;
  invoiceHref?: string;
}) {
  const t = useTranslations('renewals');
  const locale = useLocale();

  const isMembership = str(item, 'sourceType') === 'membership';
  const bucket = bucketOf(item);
  const style = BUCKET_STYLE[bucket ?? 'd30'];
  const studentName = str(item, 'studentName');
  const headline = isMembership
    ? (str(item, 'planName') ?? t('membershipLabel'))
    : (str(item, 'className') ?? str(item, 'courseName') ?? t('classLabel'));
  const courseName = str(item, 'courseName');
  const subline = !isMembership && courseName && courseName !== headline ? courseName : undefined;
  const daysRemaining = num(item, 'daysRemaining');
  const remainingSessions = num(item, 'remainingSessions');
  const endDate = str(item, 'endDate');
  const suggestedAmount = num(item, 'suggestedAmount');
  const invoiceCode = str(item, 'renewalInvoiceCode');
  const hasInvoice = bool(item, 'hasRenewalInvoice') ?? Boolean(invoiceCode);
  const statusLabel = invoiceStatusLabel(str(item, 'renewalInvoiceStatus'), t);

  const daysBadge =
    daysRemaining == null ? null : daysRemaining < 0 ? (
      <Badge variant="heart">
        <CalendarClock className="size-3.5" aria-hidden />
        {t('daysOverdue', { count: Math.abs(daysRemaining) })}
      </Badge>
    ) : daysRemaining === 0 ? (
      <Badge variant="coral">
        <CalendarClock className="size-3.5" aria-hidden />
        {t('endsToday')}
      </Badge>
    ) : (
      <Badge variant={style.badge}>
        <CalendarClock className="size-3.5" aria-hidden />
        {t('daysLeft', { count: daysRemaining })}
      </Badge>
    );

  return (
    <Card className={cn('relative overflow-hidden transition hover:-translate-y-0.5', style.card)}>
      <Mascot
        variant={bucket === 'overdue' || bucket === 'd7' ? 'coral' : 'gold'}
        mood="think"
        className="pointer-events-none absolute -bottom-5 -right-3 hidden size-28 opacity-90 sm:block"
      />
      <CardContent className="relative grid gap-3 pt-5 sm:pr-28">
        <div className="flex items-start gap-3">
          <IconTile
            icon={isMembership ? Crown : GraduationCap}
            tone={style.tone}
            className="size-11"
            iconClassName="size-5"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-black leading-tight">{headline}</p>
            <p className="truncate text-sm font-semibold text-ink-300">
              {[studentName, subline].filter(Boolean).join(' · ') ||
                (isMembership ? t('membershipLabel') : t('classLabel'))}
            </p>
          </div>
          {bucket ? (
            <Badge variant={style.badge} className="shrink-0">
              {t(
                bucket === 'overdue'
                  ? 'bucketOverdue'
                  : bucket === 'd7'
                    ? 'bucketD7'
                    : bucket === 'd14'
                      ? 'bucketD14'
                      : 'bucketD30',
              )}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {daysBadge}
          {remainingSessions != null ? (
            <Badge variant={remainingSessions <= 0 ? 'heart' : 'gem'}>
              {remainingSessions <= 0
                ? t('sessionsOut')
                : t('sessionsLeft', { count: remainingSessions })}
            </Badge>
          ) : null}
          {endDate ? (
            <Badge variant="outline">
              <CalendarDays className="size-3.5" aria-hidden />
              {t('endsOn', { date: formatDate(endDate, locale) })}
            </Badge>
          ) : null}
        </div>

        {suggestedAmount != null && suggestedAmount > 0 ? (
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-xs font-black uppercase tracking-[0.16em] text-ink-400">
              {t('suggestedAmount')}
            </span>
            <span className="text-2xl font-black tracking-tight text-star-300">
              {formatMoney(suggestedAmount, locale)}
            </span>
          </p>
        ) : null}

        {hasInvoice ? (
          <div className="grid gap-2.5">
            <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-200">
              <ReceiptText className="size-4 text-brand-300" aria-hidden />
              {invoiceCode ? t('invoiceReady', { code: invoiceCode }) : t('invoiceReady', { code: '—' })}
              {statusLabel ? (
                <Badge variant="star">{t('invoiceStatus', { status: statusLabel })}</Badge>
              ) : null}
            </p>
            <Button asChild size="lg" variant="star" className="justify-self-start">
              <Link href={invoiceHref}>
                <QrCode aria-hidden /> {t('payNow')}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-2">
            <Button asChild size="lg" variant="secondary" className="justify-self-start">
              <Link href="/tuition">
                <MessageCircleHeart aria-hidden /> {t('contactCenter')}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <p className="text-sm font-medium text-ink-400">{t('contactNote')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Banner gọn cho dashboard: chỉ nhắc khẩn cấp nhất, bấm sang trang học phí. */
function RenewalCompactBanner({ items }: { items: ApiRecord[] }) {
  const t = useTranslations('renewals');
  const locale = useLocale();
  const item = items[0];
  if (!item) return null;

  const bucket = bucketOf(item);
  const style = BUCKET_STYLE[bucket ?? 'd30'];
  const daysRemaining = num(item, 'daysRemaining');
  const remainingSessions = num(item, 'remainingSessions');
  const endDate = str(item, 'endDate');
  const suggestedAmount = num(item, 'suggestedAmount');
  const headline =
    str(item, 'className') ?? str(item, 'planName') ?? str(item, 'courseName') ?? t('compactTitle');

  return (
    <section
      aria-label={t('compactTitle')}
      className={cn(
        'ec-rise relative overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-pop)]',
        style.card,
      )}
    >
      <Mascot
        variant="gold"
        mood="think"
        className="pointer-events-none absolute -bottom-4 right-3 hidden size-24 opacity-90 md:block"
      />
      <div className="relative flex flex-wrap items-center gap-4 p-5 md:pr-32">
        <IconTile icon={CalendarClock} tone={style.tone} className="size-12" iconClassName="size-6" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-star-300">
            {t('compactTitle')}
          </p>
          <p className="truncate text-lg font-black leading-tight">
            {[str(item, 'studentName'), headline].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {daysRemaining != null ? (
              <Badge variant={style.badge}>
                {daysRemaining < 0
                  ? t('daysOverdue', { count: Math.abs(daysRemaining) })
                  : daysRemaining === 0
                    ? t('endsToday')
                    : t('daysLeft', { count: daysRemaining })}
              </Badge>
            ) : null}
            {remainingSessions != null && remainingSessions > 0 ? (
              <Badge variant="gem">{t('sessionsLeft', { count: remainingSessions })}</Badge>
            ) : null}
            {endDate ? (
              <Badge variant="outline">{t('endsOn', { date: formatDate(endDate, locale) })}</Badge>
            ) : null}
            {suggestedAmount != null && suggestedAmount > 0 ? (
              <Badge variant="star">
                <Wallet className="size-3.5" aria-hidden />
                {formatMoney(suggestedAmount, locale)}
              </Badge>
            ) : null}
          </div>
          {items.length > 1 ? (
            <p className="mt-1.5 text-sm font-semibold text-ink-300">
              {t('moreCount', { count: items.length - 1 })}
            </p>
          ) : null}
        </div>
        <Button asChild size="lg" variant="star" className="shrink-0">
          <Link href="/tuition">
            <QrCode aria-hidden /> {t('payNow')}
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function RenewalsSection({
  variant = 'full',
  invoiceHref = '/tuition',
}: {
  variant?: 'full' | 'compact';
  /** Đích CTA khi đã có hóa đơn (trang học phí truyền anchor danh sách hóa đơn). */
  invoiceHref?: string;
}) {
  const t = useTranslations('renewals');
  const renewals = useQuery({
    queryKey: ['renewals-my'],
    queryFn: endpoints.renewalsMy,
    retry: false,
    staleTime: 60_000,
  });

  // Đang tải / lỗi (gồm 404 backend cũ) / không có nhắc nào → ẩn lặng.
  if (renewals.isPending || renewals.isError) return null;
  const items = sortRenewals(asList(renewals.data));
  if (items.length === 0) return null;

  if (variant === 'compact') return <RenewalCompactBanner items={items} />;

  return (
    <section aria-labelledby="renewals-heading">
      <SectionTitle icon={CalendarClock} tone="gold" id="renewals-heading">
        {t('title')}
      </SectionTitle>
      <p className="-mt-1 mb-4 max-w-2xl font-medium text-ink-300">{t('subtitle')}</p>
      <div className="grid gap-4">
        {items.map((item, index) => (
          <RenewalCard key={idOf(item) || index} item={item} invoiceHref={invoiceHref} />
        ))}
      </div>
    </section>
  );
}
