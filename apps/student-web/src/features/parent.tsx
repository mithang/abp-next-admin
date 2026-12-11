'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarOff, CheckCircle2, FileText, Users, Wallet } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Label, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, idOf, num, str, titleOf } from '@/lib/api/types';
import { formatDate } from '@/lib/utils';

/** Phụ huynh: con đã liên kết, báo cáo học tập, xin nghỉ, đóng học phí. */
export function ParentFeature() {
  const t = useTranslations('parent');
  const locale = useLocale();
  const [childId, setChildId] = useState('');
  const [leaveDate, setLeaveDate] = useState('');
  const [reason, setReason] = useState('');

  const children = useQuery({
    queryKey: ['parent-children'],
    queryFn: endpoints.parentChildren,
    retry: false,
  });
  const reports = useQuery({
    queryKey: ['parent-reports'],
    queryFn: endpoints.parentReports,
    retry: false,
  });
  const leave = useMutation({
    mutationFn: () =>
      endpoints.parentLeaveRequest({
        studentId: childId || undefined,
        childId: childId || undefined,
        date: leaveDate,
        leaveDate,
        reason: reason.trim(),
      }),
  });

  const header = (
    <PageHeader
      title={t('title')}
      subtitle={t('subtitle')}
      action={
        <Button asChild>
          <Link href="/tuition">
            <Wallet aria-hidden /> {t('payCta')}
          </Link>
        </Button>
      }
    />
  );

  if (children.isPending && reports.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (children.isError && reports.isError) {
    return (
      <>
        {header}
        <ErrorState error={children.error} onRetry={() => void children.refetch()} />
      </>
    );
  }

  const childItems = asList(children.data);
  const reportItems = asList(reports.data);

  return (
    <div className="grid gap-10">
      {header}

      <section aria-labelledby="children-heading">
        <h2 id="children-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
          <Users className="size-5 text-brand-400" aria-hidden /> {t('childrenTitle')}
        </h2>
        {childItems.length === 0 ? (
          <EmptyState message={t('childrenEmpty')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {childItems.map((child, index) => (
              <Card key={idOf(child) || index}>
                <CardContent className="grid gap-2 pt-5">
                  <p className="text-lg font-extrabold">
                    {str(child, 'studentName', 'fullName', 'name') ?? titleOf(child)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {str(child, 'className', 'class') ? (
                      <Badge>{str(child, 'className', 'class')}</Badge>
                    ) : null}
                    {str(child, 'stageName', 'stage', 'level') ? (
                      <Badge variant="gem">{str(child, 'stageName', 'stage', 'level')}</Badge>
                    ) : null}
                    {num(child, 'streakDays', 'streak') != null ? (
                      <Badge variant="star">
                        {num(child, 'streakDays', 'streak')} {locale === 'en' ? 'days' : 'ngày'}
                      </Badge>
                    ) : null}
                    {num(child, 'stars', 'totalStars') != null ? (
                      <Badge variant="star">{num(child, 'stars', 'totalStars')} ★</Badge>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="reports-heading">
        <h2 id="reports-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
          <FileText className="size-5 text-gem-300" aria-hidden /> {t('reportsTitle')}
        </h2>
        {reportItems.length === 0 ? (
          <EmptyState message={t('reportsEmpty')} />
        ) : (
          <ul className="grid gap-3">
            {reportItems.map((report, index) => {
              const created = str(report, 'creationTime', 'createdAt', 'date', 'period');
              const body = str(report, 'summary', 'content', 'description', 'comment');
              return (
                <li key={String(report['id'] ?? index)}>
                  <Card>
                    <CardContent className="grid gap-1.5 pt-4">
                      <p className="font-extrabold">
                        {str(report, 'studentName') ?? titleOf(report)}
                      </p>
                      {body ? <p className="whitespace-pre-line text-ink-300">{body}</p> : null}
                      <div className="flex flex-wrap gap-2">
                        {num(report, 'attendanceRate', 'attendancePercent') != null ? (
                          <Badge variant="brand">
                            {num(report, 'attendanceRate', 'attendancePercent')}%
                          </Badge>
                        ) : null}
                        {num(report, 'score', 'averageScore') != null ? (
                          <Badge variant="star">{num(report, 'score', 'averageScore')}</Badge>
                        ) : null}
                        {created ? (
                          <Badge variant="outline">{formatDate(created, locale)}</Badge>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="leave-heading">
        <h2 id="leave-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
          <CalendarOff className="size-5 text-heart-400" aria-hidden /> {t('leaveTitle')}
        </h2>
        <Card>
          <CardContent className="pt-5">
            {leave.isSuccess ? (
              <p role="status" className="flex items-center gap-2 font-bold text-brand-300">
                <CheckCircle2 className="size-5" aria-hidden /> {t('leaveSuccess')}
              </p>
            ) : (
              <form
                className="grid gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (leaveDate && reason.trim()) leave.mutate();
                }}
              >
                {childItems.length > 0 ? (
                  <div>
                    <Label htmlFor="leave-child">{t('leaveChild')}</Label>
                    <select
                      id="leave-child"
                      value={childId}
                      onChange={(event) => setChildId(event.target.value)}
                      className="w-full rounded-2xl border-2 border-night-600 bg-night-800 px-4 py-3 text-base text-ink-100 focus:border-brand-400 focus:outline-none"
                    >
                      <option value="">—</option>
                      {childItems.map((child, index) => (
                        <option key={idOf(child) || index} value={idOf(child)}>
                          {str(child, 'studentName', 'fullName', 'name') ?? titleOf(child)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div>
                  <Label htmlFor="leave-date">{t('leaveDate')}</Label>
                  <Input
                    id="leave-date"
                    type="date"
                    value={leaveDate}
                    onChange={(event) => setLeaveDate(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="leave-reason">{t('leaveReason')}</Label>
                  <Textarea
                    id="leave-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    required
                  />
                </div>
                {leave.isError ? (
                  <p role="alert" className="text-sm font-semibold text-heart-400">
                    {leave.error instanceof Error ? leave.error.message : ''}
                  </p>
                ) : null}
                <Button
                  type="submit"
                  size="lg"
                  className="justify-self-start"
                  disabled={leave.isPending || !leaveDate || !reason.trim()}
                >
                  {t('leaveSubmit')}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
