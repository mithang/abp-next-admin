'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, Inbox, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/primitives';
import { ApiError } from '@/lib/api/client';

/** Trạng thái loading/empty/error dùng chung — không màn hình trắng khi API lỗi/trống. */
export function LoadingState({ rows = 3 }: { rows?: number }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-label={t('loading')} className="grid gap-4">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-28 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ message, action }: { message?: string; action?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <Inbox className="size-10 text-ink-400" aria-hidden />
        <p className="max-w-md text-ink-300">{message ?? t('empty')}</p>
        {action}
      </CardContent>
    </Card>
  );
}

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
    <Card className="border-heart-500/40">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
        <AlertTriangle className="size-10 text-heart-400" aria-hidden />
        <p className="font-bold">{t('errorTitle')}</p>
        <p className="max-w-md text-sm text-ink-300">{detail}</p>
        {onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            <RotateCcw aria-hidden /> {t('retry')}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-ink-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
