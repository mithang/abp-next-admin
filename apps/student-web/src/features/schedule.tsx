'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarCheck2, CalendarDays, DoorOpen, Ticket, UserRound } from 'lucide-react';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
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

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} icon={CalendarDays} tone="sky" />;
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
        <Card className="border-gem-400/40 bg-gradient-to-r from-gem-500/20 to-night-900">
          <CardContent className="flex items-center gap-4 pt-5">
            <IconTile icon={Ticket} tone="violet" className="size-12" iconClassName="size-6" />
            <p className="text-lg font-black">
              {t('makeupCredits')}: <span className="text-gem-300">{makeupCount}</span>
            </p>
          </CardContent>
        </Card>
      ) : null}

      <section aria-label={t('title')}>
        <SectionTitle icon={CalendarDays} tone="sky">{t('timeline')}</SectionTitle>
        {sessions.length === 0 ? (
          <EmptyState message={t('empty')} />
        ) : (
          <ul className="relative grid gap-3 before:absolute before:bottom-6 before:left-[1.65rem] before:top-6 before:w-0.5 before:bg-gradient-to-b before:from-brand-400/60 before:via-mint-400/40 before:to-transparent">
            {sessions.map((session, index) => {
              const room = str(session, 'roomName', 'room');
              const teacher = str(session, 'teacherName', 'teacher');
              const status = str(session, 'status', 'state');
              return (
                <li key={String(session['id'] ?? index)}>
                  <Card>
                    <CardContent className="relative flex flex-wrap items-center gap-4 pt-4">
                      <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-blue-600 text-white shadow-[0_6px_18px_rgb(14_165_233/0.45)] ring-4 ring-night-950">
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
        <SectionTitle icon={CalendarCheck2} tone="mint" id="attendance-heading">
          {t('attendanceTitle')}
        </SectionTitle>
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
