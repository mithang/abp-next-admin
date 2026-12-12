'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  DoorOpen,
  Hourglass,
  Ticket,
  UserRound,
  Users,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge, Input, Label, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, idOf, num, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { cn, formatDate } from '@/lib/utils';

/**
 * Xin nghỉ + học bù tự chọn slot (B9) — section trong trang Lịch học.
 * Contract: parent/leave-requests (GET/POST, PUT {id}/cancel),
 * makeup/credits?studentId=, makeup/slots?creditId=&days=14,
 * makeup/book, PUT makeup/bookings/{creditId}/cancel.
 * Phụ huynh nhiều con: chọn con như form xin nghỉ ở trang phụ huynh
 * (parent/children); học viên tự dùng studentId từ dashboard.
 */

// ---------- Helper thuần (có test) ----------

/** Phút từ nửa đêm → "18:30"; ngoài khoảng hợp lệ → ''. */
export function minutesToTime(minutes: number | null | undefined): string {
  if (minutes == null || Number.isNaN(minutes) || minutes < 0 || minutes >= 24 * 60) return '';
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "2026-12-14T00:00:00" → "2026-12-14" (giữ nguyên ngày backend trả). */
export function dateOnly(value: string | null | undefined): string {
  if (!value) return '';
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
}

/** Hiển thị ngày không lệch múi giờ: neo giữa trưa giờ địa phương. */
export function formatDay(value: string | null | undefined, locale: string): string {
  const day = dateOnly(value);
  return day ? formatDate(`${day}T12:00:00`, locale) : formatDate(value, locale);
}

/** "14/12/2026 · 18:30–20:00" cho slot/buổi học (date + start/endMinutes). */
export function formatSlotTime(
  date: string | null | undefined,
  startMinutes: number | null | undefined,
  endMinutes: number | null | undefined,
  locale: string,
): string {
  const day = formatDay(date, locale);
  const start = minutesToTime(startMinutes);
  const end = minutesToTime(endMinutes);
  if (!start) return day;
  return end ? `${day} · ${start}–${end}` : `${day} · ${start}`;
}

export type LeaveStatusKey =
  | 'leaveStatusPending'
  | 'leaveStatusApproved'
  | 'leaveStatusRejected'
  | 'leaveStatusCancelled';

/** Trạng thái đơn xin nghỉ → khóa i18n; lạ/không có → undefined (hiện raw). */
export function leaveStatusKey(status: string | null | undefined): LeaveStatusKey | undefined {
  const normalized = (status ?? '').toLowerCase();
  if (normalized.includes('pend') || normalized.includes('wait')) return 'leaveStatusPending';
  if (normalized.includes('approv')) return 'leaveStatusApproved';
  if (normalized.includes('reject') || normalized.includes('denied')) return 'leaveStatusRejected';
  if (normalized.includes('cancel')) return 'leaveStatusCancelled';
  return undefined;
}

export type CreditStatusKey =
  | 'creditStatusAvailable'
  | 'creditStatusBooked'
  | 'creditStatusUsed'
  | 'creditStatusExpired';

/** Trạng thái credit học bù (Available|Booked|Used|Expired) → khóa i18n. */
export function creditStatusKey(status: string | null | undefined): CreditStatusKey | undefined {
  const normalized = (status ?? '').toLowerCase();
  if (normalized.includes('avail')) return 'creditStatusAvailable';
  if (normalized.includes('book')) return 'creditStatusBooked';
  if (normalized.includes('expir')) return 'creditStatusExpired';
  if (normalized.includes('used') || normalized.includes('done')) return 'creditStatusUsed';
  return undefined;
}

function sessionEnd(session: ApiRecord): Date | null {
  const day = dateOnly(str(session, 'date', 'sessionDate', 'startTime', 'startsAt'));
  if (!day) return null;
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  const endMinutes = num(session, 'endMinutes') ?? num(session, 'startMinutes') ?? 23 * 60 + 59;
  return new Date(y, m - 1, d, Math.floor(endMinutes / 60), endMinutes % 60);
}

/** Buổi sắp tới (chưa kết thúc, chưa hủy) từ lịch tuần, sớm nhất trước. */
export function upcomingSessions(sessions: ApiRecord[], now: Date = new Date()): ApiRecord[] {
  return sessions
    .filter((session) => {
      if ((str(session, 'status') ?? '').toLowerCase().includes('cancel')) return false;
      const end = sessionEnd(session);
      return end != null && end.getTime() > now.getTime() && Boolean(idOf(session));
    })
    .sort((a, b) => {
      const dayDiff = dateOnly(str(a, 'date', 'sessionDate')).localeCompare(
        dateOnly(str(b, 'date', 'sessionDate')),
      );
      if (dayDiff !== 0) return dayDiff;
      return (num(a, 'startMinutes') ?? 0) - (num(b, 'startMinutes') ?? 0);
    });
}

const CREDIT_ORDER: Record<CreditStatusKey, number> = {
  creditStatusAvailable: 0,
  creditStatusBooked: 1,
  creditStatusUsed: 2,
  creditStatusExpired: 3,
};

/** Credit còn dùng/đã đặt lên trước, rồi theo hạn dùng gần nhất. */
export function sortCredits(items: ApiRecord[]): ApiRecord[] {
  return [...items].sort((a, b) => {
    const keyA = creditStatusKey(str(a, 'status'));
    const keyB = creditStatusKey(str(b, 'status'));
    const orderDiff = (keyA ? CREDIT_ORDER[keyA] : 4) - (keyB ? CREDIT_ORDER[keyB] : 4);
    if (orderDiff !== 0) return orderDiff;
    return (str(a, 'expiresAt') ?? '9999').localeCompare(str(b, 'expiresAt') ?? '9999');
  });
}

function todayLocalISO(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// ---------- UI ----------

const selectClass =
  'w-full rounded-2xl border-2 border-night-600 bg-night-950/60 px-4 py-3 text-base font-medium text-ink-100 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/20';

const LEAVE_BADGE: Record<LeaveStatusKey, 'star' | 'mint' | 'heart' | 'outline'> = {
  leaveStatusPending: 'star',
  leaveStatusApproved: 'mint',
  leaveStatusRejected: 'heart',
  leaveStatusCancelled: 'outline',
};

const CREDIT_BADGE: Record<CreditStatusKey, 'gem' | 'brand' | 'outline' | 'heart'> = {
  creditStatusAvailable: 'gem',
  creditStatusBooked: 'brand',
  creditStatusUsed: 'outline',
  creditStatusExpired: 'heart',
};

type Feedback = { kind: 'success' | 'error'; message: string } | null;

export function LeaveMakeupSection({
  sessions,
  studentId,
}: {
  /** Buổi trong lịch tuần (schedule/week) để chọn xin nghỉ theo buổi. */
  sessions: ApiRecord[];
  /** Học viên tự đăng nhập (từ dashboard); phụ huynh chọn con bên dưới. */
  studentId?: string;
}) {
  const t = useTranslations('leaveMakeup');
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [childId, setChildId] = useState('');
  const [mode, setMode] = useState<'session' | 'date'>('session');
  const [sessionId, setSessionId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [slotCredit, setSlotCredit] = useState<ApiRecord | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  // Phụ huynh: danh sách con đã liên kết (học viên tự học → lỗi/rỗng, ẩn chọn con).
  const children = useQuery({
    queryKey: ['parent-children'],
    queryFn: endpoints.parentChildren,
    retry: false,
  });
  const childItems = asList(children.data);
  const effectiveStudentId =
    childId || (childItems[0] ? idOf(childItems[0]) : studentId) || undefined;

  const leaveRequests = useQuery({
    queryKey: ['leave-requests'],
    queryFn: () => endpoints.leaveRequests(),
    retry: false,
  });
  const credits = useQuery({
    queryKey: ['makeup-credits', effectiveStudentId ?? 'self'],
    queryFn: () => endpoints.makeupCredits(effectiveStudentId),
    enabled: !children.isPending,
    retry: false,
  });
  const slotCreditId = slotCredit ? idOf(slotCredit) : '';
  const slots = useQuery({
    queryKey: ['makeup-slots', slotCreditId],
    queryFn: () => endpoints.makeupSlots(slotCreditId, 14),
    enabled: Boolean(slotCreditId),
    retry: false,
  });

  const upcoming = useMemo(() => upcomingSessions(sessions), [sessions]);
  const effectiveMode = upcoming.length > 0 ? mode : 'date';
  const selectedSession = upcoming.find((session) => idOf(session) === sessionId) ?? upcoming[0];

  const invalidateLeave = () =>
    void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
  const invalidateCredits = () => {
    void queryClient.invalidateQueries({ queryKey: ['makeup-credits'] });
    void queryClient.invalidateQueries({ queryKey: ['makeup-slots'] });
  };
  const onError = (error: unknown) =>
    setFeedback({
      kind: 'error',
      message: error instanceof Error && error.message ? error.message : t('errorGeneric'),
    });

  const createLeave = useMutation({
    mutationFn: () => {
      const sessionDay =
        effectiveMode === 'session' && selectedSession
          ? dateOnly(str(selectedSession, 'date', 'sessionDate'))
          : '';
      return endpoints.parentLeaveRequest({
        studentId: effectiveStudentId,
        sessionId:
          effectiveMode === 'session' && selectedSession ? idOf(selectedSession) : undefined,
        fromDate: sessionDay || fromDate,
        toDate: sessionDay || toDate || fromDate,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      setReason('');
      setFeedback({ kind: 'success', message: t('leaveSuccess') });
      invalidateLeave();
    },
    onError,
  });

  const cancelLeave = useMutation({
    mutationFn: (id: string) => endpoints.cancelLeaveRequest(id),
    onSuccess: () => {
      setFeedback({ kind: 'success', message: t('leaveCancelSuccess') });
      invalidateLeave();
    },
    onError,
  });

  const book = useMutation({
    mutationFn: (slotSessionId: string) =>
      endpoints.bookMakeup({ creditId: slotCreditId, sessionId: slotSessionId }),
    onSuccess: () => {
      setSlotCredit(null);
      setFeedback({ kind: 'success', message: t('bookSuccess') });
      invalidateCredits();
    },
    onError,
  });

  const cancelBooking = useMutation({
    mutationFn: (creditId: string) => endpoints.cancelMakeupBooking(creditId),
    onSuccess: () => {
      setFeedback({ kind: 'success', message: t('bookCancelSuccess') });
      invalidateCredits();
    },
    onError,
  });

  const leaveItems = asList(leaveRequests.data).filter(
    (item) =>
      childItems.length === 0 ||
      !effectiveStudentId ||
      !str(item, 'studentId') ||
      str(item, 'studentId') === effectiveStudentId,
  );
  const creditItems = sortCredits(asList(credits.data));
  const availableCount = creditItems.filter(
    (item) => creditStatusKey(str(item, 'status')) === 'creditStatusAvailable',
  ).length;
  const slotItems = asList(slots.data);

  const canSubmit =
    reason.trim().length > 0 &&
    !createLeave.isPending &&
    (effectiveMode === 'session'
      ? Boolean(selectedSession)
      : Boolean(fromDate) && (!toDate || toDate >= fromDate));

  return (
    <section aria-labelledby="leave-makeup-heading" className="grid gap-6">
      <div>
        <SectionTitle icon={CalendarOff} tone="rose" id="leave-makeup-heading">
          {t('title')}
        </SectionTitle>
        <p className="-mt-1 max-w-2xl font-medium text-ink-300">{t('subtitle')}</p>
      </div>

      {feedback ? (
        <p
          role={feedback.kind === 'success' ? 'status' : 'alert'}
          className={cn(
            'flex items-center gap-2 rounded-3xl border px-4 py-3 font-extrabold',
            feedback.kind === 'success'
              ? 'border-mint-400/40 bg-mint-500/10 text-mint-300'
              : 'border-heart-400/40 bg-heart-500/10 text-heart-400',
          )}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          ) : null}
          {feedback.message}
        </p>
      ) : null}

      {/* Form xin nghỉ: theo buổi sắp tới hoặc theo khoảng ngày. */}
      <Card className="relative overflow-hidden">
        <Mascot
          variant="rose"
          mood="think"
          className="pointer-events-none absolute -bottom-5 -right-3 hidden size-28 opacity-90 sm:block"
        />
        <CardContent className="relative grid gap-4 pt-5 sm:pr-28">
          <p className="text-lg font-black">{t('leaveFormTitle')}</p>
          {childItems.length > 1 ? (
            <div>
              <Label htmlFor="leave-makeup-child">{t('childLabel')}</Label>
              <select
                id="leave-makeup-child"
                value={effectiveStudentId ?? ''}
                onChange={(event) => setChildId(event.target.value)}
                className={selectClass}
              >
                {childItems.map((child, index) => (
                  <option key={idOf(child) || index} value={idOf(child)}>
                    {str(child, 'studentName', 'fullName', 'name') ?? titleOf(child)}
                  </option>
                ))}
              </select>
            </div>
          ) : childItems.length === 1 && childItems[0] ? (
            <p className="flex items-center gap-2 font-bold text-ink-300">
              <Users className="size-4" aria-hidden />
              {str(childItems[0], 'studentName', 'fullName', 'name') ?? titleOf(childItems[0])}
            </p>
          ) : null}

          {upcoming.length > 0 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('leaveFormTitle')}>
              <Button
                variant={effectiveMode === 'session' ? 'primary' : 'outline'}
                onClick={() => setMode('session')}
                aria-pressed={effectiveMode === 'session'}
              >
                {t('modeSession')}
              </Button>
              <Button
                variant={effectiveMode === 'date' ? 'primary' : 'outline'}
                onClick={() => setMode('date')}
                aria-pressed={effectiveMode === 'date'}
              >
                {t('modeDate')}
              </Button>
            </div>
          ) : (
            <p className="text-sm font-semibold text-ink-400">{t('noUpcomingHint')}</p>
          )}

          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSubmit) createLeave.mutate();
            }}
          >
            {effectiveMode === 'session' ? (
              <div>
                <Label htmlFor="leave-session">{t('sessionLabel')}</Label>
                <select
                  id="leave-session"
                  value={selectedSession ? idOf(selectedSession) : ''}
                  onChange={(event) => setSessionId(event.target.value)}
                  className={selectClass}
                >
                  {upcoming.map((session) => (
                    <option key={idOf(session)} value={idOf(session)}>
                      {formatSlotTime(
                        str(session, 'date', 'sessionDate'),
                        num(session, 'startMinutes'),
                        num(session, 'endMinutes'),
                        locale,
                      )}
                      {' · '}
                      {str(session, 'className', 'courseName') ?? titleOf(session)}
                      {str(session, 'topic') ? ` · ${str(session, 'topic')}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="leave-from">{t('fromDate')}</Label>
                  <Input
                    id="leave-from"
                    type="date"
                    min={todayLocalISO()}
                    value={fromDate}
                    onChange={(event) => setFromDate(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="leave-to">{t('toDate')}</Label>
                  <Input
                    id="leave-to"
                    type="date"
                    min={fromDate || todayLocalISO()}
                    value={toDate}
                    onChange={(event) => setToDate(event.target.value)}
                  />
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="leave-makeup-reason">{t('reason')}</Label>
              <Textarea
                id="leave-makeup-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t('reasonPlaceholder')}
                required
              />
            </div>
            {effectiveMode === 'date' && fromDate && toDate && toDate < fromDate ? (
              <p role="alert" className="text-sm font-semibold text-heart-400">
                {t('dateRangeError')}
              </p>
            ) : null}
            <Button type="submit" size="lg" className="justify-self-start" disabled={!canSubmit}>
              <CalendarOff aria-hidden /> {t('leaveSubmit')}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Đơn xin nghỉ của mình/con */}
        <div>
          <SectionTitle icon={Hourglass} tone="gold">
            {t('myLeaveTitle')}
          </SectionTitle>
          {leaveRequests.isPending ? (
            <LoadingState rows={2} />
          ) : leaveRequests.isError ? (
            <ErrorState error={leaveRequests.error} onRetry={() => void leaveRequests.refetch()} />
          ) : leaveItems.length === 0 ? (
            <EmptyState message={t('myLeaveEmpty')} />
          ) : (
            <ul className="grid gap-3">
              {leaveItems.map((item, index) => {
                const statusKey = leaveStatusKey(str(item, 'status'));
                const range =
                  dateOnly(str(item, 'fromDate')) &&
                  dateOnly(str(item, 'toDate')) &&
                  dateOnly(str(item, 'fromDate')) !== dateOnly(str(item, 'toDate'))
                    ? `${formatDay(str(item, 'fromDate'), locale)} – ${formatDay(str(item, 'toDate'), locale)}`
                    : formatDay(str(item, 'sessionDate') ?? str(item, 'fromDate'), locale);
                return (
                  <li key={idOf(item) || index}>
                    <Card>
                      <CardContent className="grid gap-2 pt-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-extrabold">
                            {str(item, 'className') ?? t('leaveFormTitle')}
                            {str(item, 'sessionTopic') ? ` · ${str(item, 'sessionTopic')}` : ''}
                          </p>
                          {statusKey ? (
                            <Badge variant={LEAVE_BADGE[statusKey]}>{t(statusKey)}</Badge>
                          ) : str(item, 'status') ? (
                            <Badge>{str(item, 'status')}</Badge>
                          ) : null}
                        </div>
                        <p className="text-sm font-semibold text-ink-300">
                          {[str(item, 'studentName'), range].filter(Boolean).join(' · ')}
                        </p>
                        {str(item, 'reason') ? (
                          <p className="text-sm text-ink-400">
                            {t('reason')}: {str(item, 'reason')}
                          </p>
                        ) : null}
                        {str(item, 'reviewNote') ? (
                          <p className="text-sm text-ink-400">
                            {t('reviewNote')}: {str(item, 'reviewNote')}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-2">
                          {str(item, 'creationTime') ? (
                            <Badge variant="outline">
                              {t('sentAt', { date: formatDate(str(item, 'creationTime'), locale) })}
                            </Badge>
                          ) : null}
                          {statusKey === 'leaveStatusPending' && idOf(item) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={cancelLeave.isPending}
                              onClick={() => {
                                if (window.confirm(t('leaveCancelConfirm'))) {
                                  cancelLeave.mutate(idOf(item));
                                }
                              }}
                            >
                              {t('leaveCancel')}
                            </Button>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Credit học bù + chọn slot */}
        <div>
          <SectionTitle icon={Ticket} tone="violet">
            {t('creditsTitle')}
            {availableCount > 0 ? (
              <Badge variant="gem">{t('creditsAvailable', { count: availableCount })}</Badge>
            ) : null}
          </SectionTitle>
          {credits.isPending || children.isPending ? (
            <LoadingState rows={2} />
          ) : credits.isError ? (
            <ErrorState error={credits.error} onRetry={() => void credits.refetch()} />
          ) : creditItems.length === 0 ? (
            <EmptyState message={t('creditsEmpty')} />
          ) : (
            <ul className="grid gap-3">
              {creditItems.map((credit, index) => {
                const statusKey = creditStatusKey(str(credit, 'status'));
                const muted =
                  statusKey === 'creditStatusUsed' || statusKey === 'creditStatusExpired';
                return (
                  <li key={idOf(credit) || index}>
                    <Card
                      className={cn(
                        muted && 'opacity-70',
                        statusKey === 'creditStatusAvailable' && 'border-gem-400/40',
                      )}
                    >
                      <CardContent className="grid gap-2 pt-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-extrabold">
                            {str(credit, 'sourceClassName') ?? t('creditLabel')}
                          </p>
                          {statusKey ? (
                            <Badge variant={CREDIT_BADGE[statusKey]}>{t(statusKey)}</Badge>
                          ) : str(credit, 'status') ? (
                            <Badge>{str(credit, 'status')}</Badge>
                          ) : null}
                        </div>
                        <p className="text-sm font-semibold text-ink-300">
                          {[
                            str(credit, 'studentName'),
                            str(credit, 'sourceSessionDate')
                              ? t('sourceSession', {
                                  date: formatDay(str(credit, 'sourceSessionDate'), locale),
                                })
                              : undefined,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {str(credit, 'reason') ? (
                          <p className="text-sm text-ink-400">{str(credit, 'reason')}</p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          {str(credit, 'expiresAt') ? (
                            <Badge variant={statusKey === 'creditStatusExpired' ? 'heart' : 'star'}>
                              <CalendarClock className="size-3.5" aria-hidden />
                              {t('expiresAt', {
                                date: formatDate(str(credit, 'expiresAt'), locale),
                              })}
                            </Badge>
                          ) : null}
                          {statusKey === 'creditStatusBooked' ? (
                            <Badge variant="brand">
                              {t('bookedSession', {
                                session: [
                                  str(credit, 'usedClassName'),
                                  formatSlotTime(
                                    str(credit, 'usedSessionDate'),
                                    num(credit, 'usedSessionStartMinutes'),
                                    num(credit, 'usedSessionEndMinutes'),
                                    locale,
                                  ),
                                ]
                                  .filter(Boolean)
                                  .join(' · '),
                              })}
                            </Badge>
                          ) : null}
                        </div>
                        {statusKey === 'creditStatusAvailable' ? (
                          <Button
                            size="lg"
                            variant="mint"
                            className="justify-self-start"
                            onClick={() => setSlotCredit(credit)}
                          >
                            <Ticket aria-hidden /> {t('chooseSlot')}
                          </Button>
                        ) : null}
                        {statusKey === 'creditStatusBooked' && idOf(credit) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="justify-self-start"
                            disabled={cancelBooking.isPending}
                            onClick={() => {
                              if (window.confirm(t('bookCancelConfirm'))) {
                                cancelBooking.mutate(idOf(credit));
                              }
                            }}
                          >
                            {t('bookCancel')}
                          </Button>
                        ) : null}
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Panel chọn slot học bù trống trong 14 ngày tới */}
      <Dialog
        open={Boolean(slotCredit)}
        onOpenChange={(open) => {
          if (!open) setSlotCredit(null);
        }}
      >
        <DialogContent closeLabel={t('close')} className="w-[min(94vw,36rem)]">
          <DialogTitle>{t('slotsTitle')}</DialogTitle>
          <DialogDescription>{t('slotsSubtitle')}</DialogDescription>
          <div className="mt-4 grid gap-3">
            {book.isError ? (
              <p role="alert" className="text-sm font-semibold text-heart-400">
                {book.error instanceof Error ? book.error.message : t('errorGeneric')}
              </p>
            ) : null}
            {slots.isPending ? (
              <LoadingState rows={2} />
            ) : slots.isError ? (
              <ErrorState error={slots.error} onRetry={() => void slots.refetch()} />
            ) : slotItems.length === 0 ? (
              <EmptyState message={t('slotsEmpty')} />
            ) : (
              <ul className="grid max-h-[55dvh] gap-3 overflow-y-auto pr-1">
                {slotItems.map((slot, index) => {
                  const remaining = num(slot, 'remainingSeats');
                  const full = remaining != null && remaining <= 0;
                  return (
                    <li key={str(slot, 'sessionId') ?? index}>
                      <Card className={cn(full && 'opacity-60')}>
                        <CardContent className="grid gap-2 pt-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-extrabold">
                              {str(slot, 'className') ?? t('creditLabel')}
                              {str(slot, 'courseName') &&
                              str(slot, 'courseName') !== str(slot, 'className')
                                ? ` · ${str(slot, 'courseName')}`
                                : ''}
                            </p>
                            {remaining != null ? (
                              <Badge variant={full ? 'heart' : 'mint'}>
                                {full
                                  ? t('slotFull')
                                  : t('seatsLeft', { count: remaining })}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="flex items-center gap-1.5 text-sm font-bold text-brand-300">
                            <CalendarClock className="size-4" aria-hidden />
                            {formatSlotTime(
                              str(slot, 'date'),
                              num(slot, 'startMinutes'),
                              num(slot, 'endMinutes'),
                              locale,
                            )}
                          </p>
                          {str(slot, 'topic') ? (
                            <p className="text-sm text-ink-300">{str(slot, 'topic')}</p>
                          ) : null}
                          <div className="flex flex-wrap gap-2">
                            {str(slot, 'teacherName') ? (
                              <Badge>
                                <UserRound className="size-3.5" aria-hidden />{' '}
                                {str(slot, 'teacherName')}
                              </Badge>
                            ) : null}
                            {str(slot, 'roomName') ? (
                              <Badge>
                                <DoorOpen className="size-3.5" aria-hidden /> {str(slot, 'roomName')}
                              </Badge>
                            ) : null}
                            {num(slot, 'maxStudents') != null ? (
                              <Badge variant="outline">
                                {t('maxStudents', { count: num(slot, 'maxStudents') ?? 0 })}
                              </Badge>
                            ) : null}
                          </div>
                          <Button
                            variant="mint"
                            className="justify-self-start"
                            disabled={full || book.isPending || !str(slot, 'sessionId')}
                            onClick={() => {
                              const sessionIdValue = str(slot, 'sessionId');
                              if (sessionIdValue) book.mutate(sessionIdValue);
                            }}
                          >
                            <Ticket aria-hidden /> {t('bookSlot')}
                          </Button>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
