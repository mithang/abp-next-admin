'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Bell } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, bool, str, titleOf } from '@/lib/api/types';
import { formatDate, cn } from '@/lib/utils';

export function NotificationsFeature() {
  const t = useTranslations('notifications');
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: endpoints.notifications,
    retry: false,
  });
  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;

  if (query.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  const items = asList(query.data);
  return (
    <div>
      {header}
      {items.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <ul className="grid gap-3">
          {items.map((item, index) => {
            const isRead = bool(item, 'isRead', 'read') ?? false;
            const created = str(item, 'creationTime', 'createdAt', 'sentAt', 'date');
            const body = str(item, 'body', 'message', 'content', 'description');
            return (
              <li key={String(item['id'] ?? index)}>
                <Card className={cn(!isRead && 'border-brand-500/50')}>
                  <CardContent className="flex items-start gap-3 pt-4">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-2xl',
                        isRead ? 'bg-night-800 text-ink-400' : 'bg-brand-500/15 text-brand-300',
                      )}
                    >
                      <Bell className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{titleOf(item)}</p>
                      {body ? <p className="mt-0.5 text-sm text-ink-300">{body}</p> : null}
                      {created ? (
                        <p className="mt-1 text-xs font-semibold text-ink-400">
                          {formatDate(created, locale, true)}
                        </p>
                      ) : null}
                    </div>
                    {!isRead ? <Badge variant="brand">●</Badge> : null}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
