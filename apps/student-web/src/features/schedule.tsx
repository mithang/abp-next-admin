'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, DoorOpen, Ticket, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, num, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { formatDate } from '@/lib/utils';

function attendanceBadge(status: string | undefined, t: ReturnType<typeof useTranslations>) {
  const normalized = (status ?? '').toLowerCase();
  if (normalized.includes('present') || normalized === 'co-mat') {
    return <Badge variant="brand">{t('present')}</Badge>;
  }
  if (normalized.includes('late')) return <Badge variant="star">{t('late')}</Badge>;
  if (normalized.includes('excus') || normalized.includes('leave')) {
    return <Badge variant="gem">{t('excused')}</Badge>;
  }
  if (normalized.includes('absent')) return <Badge variant="heart">{t('absent')}</Badge>;
  return status ? <Badge>{status}</Badge> : null;
}

function sessionTime(session: ApiRecord, locale: string): string {
  const start = str(session, 'startTime', 'startsAt', 'startAt', 'date', 'sessionDate');
  const end = str(session, 'endTime', 'endsAt', 'endAt');
  if (!start) return '';
  return end
    ? `${formatDate(start, locale, true)} – ${formatDate(end, locale, true)}`
    : formatDate(start, locale, true);
}

/** Lịch học (schedule/week, fallback sessions theo khoảng ngày) + điểm danh. */
export function ScheduleFeature() {
  const t = useTranslations('schedule');
  const locale = useLocale();

  const week = useQuery({ queryKey: ['schedule-week'], queryFn: endpoints.scheduleWeek });
  const dashboard = useQuery({
    queryKey: ['dashboard-student'],
    queryFn: endpoints.studentDashboard,
    retry: false,
  });
  const makeup = useQuery({
    queryKey: ['makeup-credits'],
    queryFn: endpoints.makeupCredits,
    retry: false,
  });

  const dash = asRecord(dashboard.data);
  const studentId = str(dash, 'studentId') ?? str(asRecord(dash['student']), 'id');
  const attendance = useQuery({
    queryKey: ['attendance', studentId],
    queryFn: () => endpoints.attendanceOfStudent(studentId ?? ''),
    enabled: Boolean(studentId),
    retry: false,
  });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;
  if (week.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (week.isError) {
    return (
      <>
        {header}
        <ErrorState error={week.error} onRetry={() => void week.refetch()} />
      </>
    );
  }

  let sessions = asList(week.data);
  if (sessions.length === 0) {
    sessions = asList(asRecord(week.data)['sessions']);
  }
  const attendanceItems = asList(attendance.data);
  const makeupRecord = asRecord(makeup.data);
  const makeupCount =
    num(makeupRecord, 'remaining', 'credits', 'balance', 'count') ??
    (Array.isArray(makeup.data) ? makeup.data.length : undefined);

  return (
    <div className="grid gap-8">
      {header}

      {makeupCount != null ? (
        <Card className="border-gem-500/40 bg-gem-500/10">
          <CardContent className="flex items-center gap-3 pt-5">
            <Ticket className="size-7 text-gem-300" aria-hidden />
            <p className="font-extrabold">
              {t('makeupCredits')}: {makeupCount}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <section aria-label={t('title')}>
        {sessions.length === 0 ? (
          <EmptyState message={t('empty')} />
        ) : (
          <ul className="grid gap-3">
            {sessions.map((session, index) => {
              const room = str(session, 'roomName', 'room');
              const teacher = str(session, 'teacherName', 'teacher');
              const status = str(session, 'status', 'state');
              return (
                <li key={String(session['id'] ?? index)}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-4 pt-4">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-500/15 text-brand-300">
                        <CalendarDays className="size-6" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-extrabold">
                          {str(session, 'className', 'courseName') ?? titleOf(session)}
                        </p>
                        <p className="text-sm text-ink-400">{sessionTime(session, locale)}</p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {room ? (
                            <Badge>
                              <DoorOpen className="size-3.5" aria-hidden /> {t('room')}: {room}
                            </Badge>
                          ) : null}
                          {teacher ? (
                            <Badge>
                              <UserRound className="size-3.5" aria-hidden /> {t('teacher')}:{' '}
                              {teacher}
                            </Badge>
                          ) : null}
                          {status ? <Badge variant="outline">{status}</Badge> : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="attendance-heading">
        <h2 id="attendance-heading" className="mb-3 text-xl font-extrabold">
          {t('attendanceTitle')}
        </h2>
        {!studentId || attendance.isError || attendanceItems.length === 0 ? (
          <EmptyState message={t('attendanceEmpty')} />
        ) : (
          <ul className="grid gap-2.5">
            {attendanceItems.map((item, index) => (
              <li key={String(item['id'] ?? index)}>
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
                    <div>
                      <p className="font-bold">
                        {str(item, 'className', 'sessionTitle') ?? titleOf(item)}
                      </p>
                      <p className="text-sm text-ink-400">
                        {formatDate(
                          str(item, 'date', 'sessionDate', 'checkedAt', 'startTime'),
                          locale,
                          true,
                        )}
                      </p>
                    </div>
                    {attendanceBadge(str(item, 'status', 'attendanceStatus'), t)}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
