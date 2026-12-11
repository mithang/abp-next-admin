'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/primitives';
import { IconTile } from '@/components/gamification/widgets';
import { Mascot } from '@/components/gamification/mascot';
import { ApiError } from '@/lib/api/client';

/** Loading skeleton shimmer hình dáng giống thẻ thật — không màn hình trắng. */
export function LoadingState({ rows = 3 }: { rows?: number }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-label={t('loading')} className="grid gap-4">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 !rounded-full" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-6 w-2/5 !rounded-full" />
          <Skeleton className="h-4 w-3/5 !rounded-full" />
        </div>
      </div>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-32 w-full" />
      ))}
      <span className="sr-only">{t('loading')}</span>
    </div>
  );
}

/** Empty state có mascot ngủ + hành động gợi ý. */
export function EmptyState({ message, action }: { message?: string; action?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <Card className="overflow-hidden">
      <CardContent className="relative flex flex-col items-center gap-3 py-10 text-center">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-brand-500/15 blur-3xl"
        />
        <Mascot mood="sleep" className="ec-float relative size-28" />
        <p className="relative max-w-md font-semibold leading-relaxed text-ink-300">
          {message ?? t('empty')}
        </p>
        {action ? <div className="relative">{action}</div> : null}
      </CardContent>
    </Card>
  );
}

/** Error state có mascot buồn + nút thử lại. */
export function ErrorState({
  error,
  onRetry,
  message,
}: {
  error?: unknown;
  onRetry?: () => void;
  message?: string;
}) {
  const t = useTranslations('common');
  const detail =
    message ??
    (error instanceof ApiError && error.status !== 0 ? error.message : t('errorGeneric'));
  return (
    <Card className="overflow-hidden border-heart-500/40">
      <CardContent
        className="relative flex flex-col items-center gap-3 py-10 text-center"
        role="alert"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-heart-500/15 blur-3xl"
        />
        <Mascot mood="sad" variant="rose" className="relative size-28" />
        <p className="relative text-xl font-black">{t('errorTitle')}</p>
        <p className="relative max-w-md text-sm leading-relaxed text-ink-300">{detail}</p>
        {onRetry ? (
          <Button variant="secondary" size="lg" onClick={onRetry} className="relative">
            <RotateCcw aria-hidden /> {t('retry')}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Header trang: icon tile gradient + tiêu đề lớn + mô tả + hành động. */
export function PageHeader({
  title,
  subtitle,
  action,
  icon,
  tone = 'sky',
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  icon?: LucideIcon;
  tone?: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
  eyebrow?: string;
}) {
  return (
    <div className="ec-rise mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {icon ? (
          <IconTile icon={icon} tone={tone} className="size-14 !rounded-3xl" iconClassName="size-7" />
        ) : null}
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-black uppercase tracking-[0.18em] text-brand-300">{eyebrow}</p>
          ) : null}
          <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h1>
          {subtitle ? (
            <p className="mt-1 max-w-2xl leading-relaxed text-ink-400">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {action}
    </div>
  );
}
