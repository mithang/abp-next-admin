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
  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Bell} tone="sky" />;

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
                <Card className={cn('transition hover:-translate-y-0.5', !isRead && 'border-brand-400/60 bg-gradient-to-r from-brand-500/10 to-night-900')}>
                  <CardContent className="flex items-start gap-3.5 pt-4">
                    <span
                      className={cn(
                        'relative grid size-12 shrink-0 place-items-center rounded-2xl text-white',
                        isRead
                          ? 'bg-night-700 text-ink-400'
                          : 'bg-gradient-to-br from-brand-400 to-blue-600 shadow-[0_6px_18px_rgb(14_165_233/0.45)]',
                      )}
                    >
                      <Bell className="size-6" aria-hidden />
                      {!isRead ? (
                        <span className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-night-900 bg-heart-500" aria-hidden />
                      ) : null}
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
                    {!isRead ? <Badge variant="brand">{t('unread')}</Badge> : <Badge variant="outline">{t('read')}</Badge>}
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
