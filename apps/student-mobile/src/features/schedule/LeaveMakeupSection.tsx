import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  QueryState,
  SectionHeader,
  SkeletonCards,
  textStyles,
} from '../../components/design/ui';
import { Field } from '../../components/design/Field';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { colors, radius } from '../../components/design/theme';
import { formatDate, type AnyRecord } from '../../lib/normalize';
import { getParentChildren, getStudentDashboard } from '../home/api';
import {
  bookMakeupSlot,
  cancelLeaveRequest,
  cancelMakeupBooking,
  createLeaveRequest,
  getLeaveRequests,
  getMakeupCredits,
  getMakeupSlots,
} from './api';
import {
  parseLeaveRequests,
  parseMakeupCredits,
  parseMakeupSlots,
  resolveStudentOptions,
  slotIsFull,
  timeRangeLabel,
  toDateKey,
  upcomingSessionOptions,
  validateLeaveRequest,
  type LeaveRequestItem,
  type LeaveValidationError,
  type MakeupCreditItem,
  type MakeupSlotItem,
  type UpcomingSessionOption,
} from './leave-makeup';

export const LEAVE_REQUESTS_QUERY_KEY = ['ec', 'leave-requests'] as const;
export const MAKEUP_CREDITS_QUERY_KEY = ['ec', 'makeup'] as const;

const VALIDATION_KEYS: Record<LeaveValidationError, string> = {
  student: 'leaveMakeup.validationStudent',
  reason: 'leaveMakeup.validationReason',
  dates: 'leaveMakeup.validationDates',
  pastDate: 'leaveMakeup.validationPastDate',
};

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return '';
}

function dateLabel(value: string, language: string): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function LeaveStatusChip({ status }: { status: string }) {
  const { t } = useTranslation();
  if (status === 'Pending')
    return <Chip label={t('leaveMakeup.statusPending')} icon="clock" color={colors.amber} filled />;
  if (status === 'Approved')
    return (
      <Chip label={t('leaveMakeup.statusApproved')} icon="check" color={colors.green} filled />
    );
  if (status === 'Rejected')
    return <Chip label={t('leaveMakeup.statusRejected')} icon="x" color={colors.coral} filled />;
  if (status === 'Cancelled')
    return <Chip label={t('leaveMakeup.statusCancelled')} icon="x" color={colors.muted} />;
  return status ? <Chip label={status} color={colors.primary} /> : null;
}

function CreditStatusChip({ status }: { status: string }) {
  const { t } = useTranslation();
  if (status === 'Available')
    return (
      <Chip label={t('leaveMakeup.statusAvailable')} icon="refresh" color={colors.teal} filled />
    );
  if (status === 'Booked')
    return (
      <Chip label={t('leaveMakeup.statusBooked')} icon="calendar" color={colors.primary} filled />
    );
  if (status === 'Used')
    return <Chip label={t('leaveMakeup.statusUsed')} icon="check" color={colors.green} filled />;
  if (status === 'Expired')
    return <Chip label={t('leaveMakeup.statusExpired')} icon="clock" color={colors.muted} />;
  return status ? <Chip label={status} color={colors.primary} /> : null;
}

function DetailRows({ rows }: { rows: [string, string][] }) {
  const visible = rows.filter(([, value]) => value);
  if (!visible.length) return null;
  return (
    <View>
      {visible.map(([label, value]) => (
        <View
          key={label}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 14,
            paddingVertical: 5,
          }}
        >
          <Text style={textStyles.muted}>{label}</Text>
          <Text style={{ color: colors.text, fontWeight: '800', flex: 1, textAlign: 'right' }}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function SelectableRow({
  title,
  subtitle,
  selected,
  onPress,
  testID,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? 'rgba(47,168,255,0.16)' : 'rgba(6,10,24,0.55)',
        paddingHorizontal: 14,
        paddingVertical: 11,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          borderWidth: 2,
          borderColor: selected ? colors.primary : colors.faint,
          backgroundColor: selected ? colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected ? <Icon name="check" size={15} color="#FFFFFF" /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
        {subtitle ? <Text style={textStyles.muted}>{subtitle}</Text> : null}
      </View>
    </Pressable>
  );
}

function LeaveRequestCard({
  item,
  onCancel,
  cancelling,
}: {
  item: LeaveRequestItem;
  onCancel: (item: LeaveRequestItem) => void;
  cancelling: boolean;
}) {
  const { t, i18n } = useTranslation();
  const range =
    item.fromDate && item.toDate && item.fromDate !== item.toDate
      ? `${dateLabel(item.fromDate, i18n.language)} – ${dateLabel(item.toDate, i18n.language)}`
      : dateLabel(item.sessionDate || item.fromDate, i18n.language);
  const sessionText = [item.className, item.sessionTopic].filter(Boolean).join(' · ');
  return (
    <Card accent="rgba(255,176,32,0.45)">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBadge icon="calendar" gradient="amber" size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={textStyles.h3}>{range || t('leaveMakeup.myRequests')}</Text>
          {item.studentName ? <Text style={textStyles.muted}>{item.studentName}</Text> : null}
        </View>
        <LeaveStatusChip status={item.status} />
      </View>
      {item.reason ? <Text style={textStyles.body}>{item.reason}</Text> : null}
      <DetailRows
        rows={[
          [t('leaveMakeup.session'), sessionText],
          [t('leaveMakeup.reviewNote'), item.reviewNote],
          [
            t('leaveMakeup.createdAt'),
            item.creationTime ? formatDate(item.creationTime, i18n.language) : '',
          ],
        ]}
      />
      {item.status === 'Pending' && item.id ? (
        <GhostButton
          title={t('leaveMakeup.cancelRequest')}
          icon="x"
          danger
          loading={cancelling}
          testID={`leave-cancel-${item.id}`}
          onPress={() =>
            Alert.alert(t('leaveMakeup.cancelRequest'), t('leaveMakeup.cancelRequestConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('leaveMakeup.cancelRequest'),
                style: 'destructive',
                onPress: () => onCancel(item),
              },
            ])
          }
        />
      ) : null}
    </Card>
  );
}

function MakeupCreditCard({
  credit,
  onChooseSlot,
  onCancelBooking,
  cancelling,
}: {
  credit: MakeupCreditItem;
  onChooseSlot: (credit: MakeupCreditItem) => void;
  onCancelBooking: (credit: MakeupCreditItem) => void;
  cancelling: boolean;
}) {
  const { t, i18n } = useTranslation();
  const bookedText = [
    credit.usedClassName,
    credit.usedSessionDate ? dateLabel(credit.usedSessionDate, i18n.language) : '',
    timeRangeLabel(credit.usedSessionStartMinutes, credit.usedSessionEndMinutes),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card accent="rgba(45,212,191,0.45)">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBadge icon="refresh" gradient="teal" size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={textStyles.h3}>
            {credit.sourceClassName || t('leaveMakeup.creditsTitle')}
          </Text>
          {credit.studentName ? <Text style={textStyles.muted}>{credit.studentName}</Text> : null}
        </View>
        <CreditStatusChip status={credit.status} />
      </View>
      <DetailRows
        rows={[
          [
            t('leaveMakeup.creditFrom'),
            credit.sourceSessionDate ? dateLabel(credit.sourceSessionDate, i18n.language) : '',
          ],
          [t('leaveMakeup.creditReason'), credit.reason],
          [
            t('leaveMakeup.creditExpires'),
            credit.expiresAt ? dateLabel(credit.expiresAt, i18n.language) : '',
          ],
          [
            credit.status === 'Used' ? t('leaveMakeup.usedFor') : t('leaveMakeup.bookedFor'),
            credit.status === 'Booked' || credit.status === 'Used' ? bookedText : '',
          ],
        ]}
      />
      {credit.status === 'Available' ? (
        <GradientButton
          title={t('leaveMakeup.chooseSlot')}
          icon="calendar"
          gradient="teal"
          testID={`makeup-choose-${credit.id}`}
          onPress={() => onChooseSlot(credit)}
        />
      ) : null}
      {credit.status === 'Booked' ? (
        <GhostButton
          title={t('leaveMakeup.cancelBooking')}
          icon="x"
          danger
          loading={cancelling}
          testID={`makeup-cancel-booking-${credit.id}`}
          onPress={() =>
            Alert.alert(t('leaveMakeup.cancelBooking'), t('leaveMakeup.cancelBookingConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('leaveMakeup.cancelBooking'),
                style: 'destructive',
                onPress: () => onCancelBooking(credit),
              },
            ])
          }
        />
      ) : null}
    </Card>
  );
}

function SlotCard({
  slot,
  onBook,
  booking,
}: {
  slot: MakeupSlotItem;
  onBook: (slot: MakeupSlotItem) => void;
  booking: boolean;
}) {
  const { t, i18n } = useTranslation();
  const full = slotIsFull(slot);
  const title = slot.topic || slot.className || slot.courseName || t('leaveMakeup.slotsTitle');
  const meta = [
    slot.className && slot.className !== title ? slot.className : '',
    slot.courseName && slot.courseName !== title ? slot.courseName : '',
    slot.teacherName ? `${t('schedule.teacher')}: ${slot.teacherName}` : '',
    slot.roomName ? `${t('schedule.room')}: ${slot.roomName}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card style={{ padding: 15 }} accent={full ? undefined : 'rgba(45,212,191,0.4)'}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
        <View
          style={{
            width: 54,
            minHeight: 60,
            borderRadius: 16,
            backgroundColor: colors.surface3,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 6,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900', lineHeight: 22 }}>
            {slot.date ? new Date(slot.date).getDate() : '—'}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
            {slot.date
              ? new Date(slot.date).toLocaleDateString(
                  i18n.language.startsWith('en') ? 'en-US' : 'vi-VN',
                  { month: 'short' },
                )
              : ''}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={textStyles.h3}>{title}</Text>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <Icon name="clock" size={15} color={colors.primary} />
            <Text style={textStyles.muted}>
              {[
                dateLabel(slot.date, i18n.language),
                timeRangeLabel(slot.startMinutes, slot.endMinutes),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          {meta ? <Text style={textStyles.muted}>{meta}</Text> : null}
          {slot.remainingSeats != null ? (
            <Chip
              label={
                full
                  ? t('leaveMakeup.seatsFull')
                  : t('leaveMakeup.seatsLeft', { count: slot.remainingSeats })
              }
              icon="users"
              color={full ? colors.coral : colors.green}
            />
          ) : null}
        </View>
      </View>
      <GradientButton
        title={full ? t('leaveMakeup.seatsFull') : t('leaveMakeup.book')}
        icon="check"
        gradient="teal"
        disabled={full}
        loading={booking}
        testID={`makeup-book-${slot.sessionId}`}
        onPress={() => onBook(slot)}
      />
    </Card>
  );
}

/**
 * B9 — Section "Xin nghỉ & học bù" trong tab Lịch học.
 * studentId: dashboard/student.myStudent (học viên) hoặc parent/children
 * (phụ huynh, chọn con khi có nhiều con). Chưa biết studentId thì vẫn đọc
 * danh sách để backend tự scope, nhưng không gửi đơn thiếu studentId.
 */
export function LeaveMakeupSection({ sessions }: { sessions: AnyRecord[] }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const todayKey = toDateKey(new Date());
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [fromDate, setFromDate] = useState(todayKey);
  const [toDate, setToDate] = useState(todayKey);
  const [reason, setReason] = useState('');
  const [validation, setValidation] = useState<LeaveValidationError[]>([]);
  const [slotCredit, setSlotCredit] = useState<MakeupCreditItem | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const dashboard = useQuery({
    queryKey: ['ec', 'dashboard'],
    queryFn: getStudentDashboard,
    retry: false,
    staleTime: 60_000,
  });
  const children = useQuery({
    queryKey: ['ec', 'parent-children'],
    queryFn: getParentChildren,
    retry: false,
    staleTime: 60_000,
  });
  const studentOptions = useMemo(
    () => resolveStudentOptions(dashboard.data, children.data),
    [dashboard.data, children.data],
  );
  const studentId =
    selectedStudentId && studentOptions.some((option) => option.id === selectedStudentId)
      ? selectedStudentId
      : (studentOptions[0]?.id ?? '');

  const leaveRequests = useQuery({
    queryKey: LEAVE_REQUESTS_QUERY_KEY,
    queryFn: () => getLeaveRequests(),
    retry: false,
  });
  const credits = useQuery({
    queryKey: [...MAKEUP_CREDITS_QUERY_KEY, studentId],
    queryFn: () => getMakeupCredits(studentId || undefined),
    retry: false,
  });
  const slots = useQuery({
    queryKey: ['ec', 'makeup-slots', slotCredit?.id],
    queryFn: () => getMakeupSlots(slotCredit?.id ?? '', 14),
    enabled: Boolean(slotCredit?.id),
    retry: false,
  });

  const leaveItems = parseLeaveRequests(leaveRequests.data);
  const creditItems = parseMakeupCredits(credits.data);
  const slotItems = parseMakeupSlots(slots.data);
  const upcoming = useMemo(() => upcomingSessionOptions(sessions), [sessions]);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY });
    void qc.invalidateQueries({ queryKey: MAKEUP_CREDITS_QUERY_KEY });
    void qc.invalidateQueries({ queryKey: ['ec', 'sessions'] });
    void qc.invalidateQueries({ queryKey: ['ec', 'schedule-week'] });
    void qc.invalidateQueries({ queryKey: ['ec', 'attendance'] });
  };

  const createLeave = useMutation({
    mutationFn: () =>
      createLeaveRequest({ studentId, sessionId: selectedSessionId, fromDate, toDate, reason }),
    onSuccess: () => {
      setReason('');
      setSelectedSessionId('');
      setValidation([]);
      setNotice({ kind: 'success', text: t('leaveMakeup.submitSuccess') });
      invalidateAll();
    },
    onError: (error) =>
      setNotice({
        kind: 'error',
        text: errorMessage(error) || t('leaveMakeup.submitError'),
      }),
  });

  const cancelLeave = useMutation({
    mutationFn: (item: LeaveRequestItem) => cancelLeaveRequest(item.id),
    onSuccess: () => {
      setNotice({ kind: 'success', text: t('leaveMakeup.cancelSuccess') });
      invalidateAll();
    },
    onError: (error) =>
      setNotice({ kind: 'error', text: errorMessage(error) || t('leaveMakeup.cancelError') }),
  });

  const bookSlot = useMutation({
    mutationFn: (slot: MakeupSlotItem) => bookMakeupSlot(slotCredit?.id ?? '', slot.sessionId),
    onSuccess: () => {
      setSlotCredit(null);
      setNotice({ kind: 'success', text: t('leaveMakeup.bookSuccess') });
      invalidateAll();
    },
    onError: (error) =>
      setNotice({ kind: 'error', text: errorMessage(error) || t('leaveMakeup.bookError') }),
  });

  const cancelBooking = useMutation({
    mutationFn: (credit: MakeupCreditItem) => cancelMakeupBooking(credit.id),
    onSuccess: () => {
      setNotice({ kind: 'success', text: t('leaveMakeup.cancelBookingSuccess') });
      invalidateAll();
    },
    onError: (error) =>
      setNotice({
        kind: 'error',
        text: errorMessage(error) || t('leaveMakeup.cancelBookingError'),
      }),
  });

  const chooseSession = (option: UpcomingSessionOption | null) => {
    if (!option) {
      setSelectedSessionId('');
      return;
    }
    setSelectedSessionId(option.id);
    setFromDate(option.dateKey);
    setToDate(option.dateKey);
  };

  const submit = () => {
    const errors = validateLeaveRequest({
      studentId,
      sessionId: selectedSessionId,
      fromDate,
      toDate,
      reason,
    });
    setValidation(errors);
    setNotice(null);
    if (!errors.length) createLeave.mutate();
  };

  return (
    <View style={{ gap: 12 }} testID="leave-makeup-section">
      <SectionHeader title={t('leaveMakeup.title')} icon="refresh" />
      <Text style={textStyles.muted}>{t('leaveMakeup.subtitle')}</Text>

      {notice ? (
        <Card
          accent={notice.kind === 'success' ? 'rgba(46,213,115,0.55)' : 'rgba(255,90,118,0.55)'}
          style={{ padding: 14 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon
              name={notice.kind === 'success' ? 'check' : 'alert'}
              size={20}
              color={notice.kind === 'success' ? colors.green : colors.coral}
            />
            <Text style={[textStyles.body, { flex: 1, fontWeight: '700' }]}>{notice.text}</Text>
          </View>
        </Card>
      ) : null}

      <Card style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Mascot size={64} mood="think" variant="violet" float />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={textStyles.h3}>{t('leaveMakeup.formTitle')}</Text>
            <Text style={textStyles.muted}>{t('leaveMakeup.formHint')}</Text>
          </View>
        </View>

        {studentOptions.length > 1 ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>
              {t('leaveMakeup.student')}
            </Text>
            {studentOptions.map((option) => (
              <SelectableRow
                key={option.id}
                title={option.name || t('leaveMakeup.student')}
                selected={studentId === option.id}
                testID={`leave-student-${option.id}`}
                onPress={() => setSelectedStudentId(option.id)}
              />
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>
            {t('leaveMakeup.selectSession')}
          </Text>
          <SelectableRow
            title={t('leaveMakeup.noSessionOption')}
            subtitle={t('leaveMakeup.noSessionHint')}
            selected={!selectedSessionId}
            testID="leave-session-none"
            onPress={() => chooseSession(null)}
          />
          {upcoming.length ? (
            upcoming.map((option) => (
              <SelectableRow
                key={option.id}
                title={option.topic || option.className || t('leaveMakeup.session')}
                subtitle={[
                  dateLabel(option.date, i18n.language),
                  timeRangeLabel(option.startMinutes, option.endMinutes),
                  option.className && option.className !== option.topic ? option.className : '',
                  option.teacherName ? `${t('schedule.teacher')}: ${option.teacherName}` : '',
                  option.roomName ? `${t('schedule.room')}: ${option.roomName}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                selected={selectedSessionId === option.id}
                testID={`leave-session-${option.id}`}
                onPress={() => chooseSession(option)}
              />
            ))
          ) : (
            <Text style={textStyles.muted}>{t('leaveMakeup.noUpcoming')}</Text>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field
              label={t('leaveMakeup.fromDate')}
              value={fromDate}
              onChangeText={setFromDate}
              placeholder={t('leaveMakeup.datePlaceholder')}
              icon="calendar"
              autoCapitalize="none"
              testID="leave-from-date"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={t('leaveMakeup.toDate')}
              value={toDate}
              onChangeText={setToDate}
              placeholder={t('leaveMakeup.datePlaceholder')}
              icon="calendar"
              autoCapitalize="none"
              testID="leave-to-date"
            />
          </View>
        </View>

        <Field
          label={t('leaveMakeup.reason')}
          value={reason}
          onChangeText={setReason}
          placeholder={t('leaveMakeup.reasonPlaceholder')}
          icon="pen"
          multiline
          testID="leave-reason"
        />

        {!studentId && !dashboard.isLoading && !children.isLoading ? (
          <Text style={{ color: colors.amber, fontWeight: '700' }}>
            {t('leaveMakeup.unknownStudent')}
          </Text>
        ) : null}
        {validation.map((error) => (
          <Text key={error} style={{ color: colors.coral, fontWeight: '700' }}>
            {t(VALIDATION_KEYS[error])}
          </Text>
        ))}

        <GradientButton
          title={t('leaveMakeup.submit')}
          icon="send"
          gradient="amber"
          loading={createLeave.isPending}
          testID="leave-submit"
          onPress={submit}
        />
      </Card>

      <SectionHeader title={t('leaveMakeup.myRequests')} icon="notebook" />
      <QueryState
        isLoading={leaveRequests.isLoading}
        isError={leaveRequests.isError}
        error={leaveRequests.error}
        isEmpty={!leaveItems.length}
        emptyMessage={t('leaveMakeup.requestsEmpty')}
        emptyMood="sleep"
        onRetry={() => void leaveRequests.refetch()}
      >
        <View style={{ gap: 11 }}>
          {leaveItems.map((item, index) => (
            <FadeIn key={item.id} delay={index * 40}>
              <LeaveRequestCard
                item={item}
                onCancel={(target) => cancelLeave.mutate(target)}
                cancelling={cancelLeave.isPending}
              />
            </FadeIn>
          ))}
        </View>
      </QueryState>

      <SectionHeader title={t('leaveMakeup.creditsTitle')} icon="refresh" />
      <Text style={textStyles.muted}>{t('leaveMakeup.creditsSubtitle')}</Text>
      <QueryState
        isLoading={credits.isLoading}
        isError={credits.isError}
        error={credits.error}
        isEmpty={!creditItems.length}
        emptyMessage={t('leaveMakeup.creditsEmpty')}
        emptyMood="happy"
        onRetry={() => void credits.refetch()}
      >
        <View style={{ gap: 11 }}>
          {creditItems.map((credit, index) => (
            <FadeIn key={credit.id} delay={index * 40}>
              <MakeupCreditCard
                credit={credit}
                onChooseSlot={setSlotCredit}
                onCancelBooking={(target) => cancelBooking.mutate(target)}
                cancelling={cancelBooking.isPending}
              />
            </FadeIn>
          ))}
        </View>
      </QueryState>

      <Modal
        visible={Boolean(slotCredit)}
        transparent
        animationType="slide"
        onRequestClose={() => setSlotCredit(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(3,6,16,0.72)',
            justifyContent: 'flex-end',
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('leaveMakeup.close')}
            onPress={() => setSlotCredit(null)}
            style={{ flex: 1 }}
          />
          <View
            style={{
              maxHeight: '86%',
              backgroundColor: colors.bg2,
              borderTopLeftRadius: radius.xxl,
              borderTopRightRadius: radius.xxl,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 18,
              paddingTop: 12,
              paddingBottom: 22,
              gap: 12,
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 48,
                height: 5,
                borderRadius: 3,
                backgroundColor: colors.border,
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Mascot size={58} mood="happy" variant="teal" float />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={textStyles.h2}>{t('leaveMakeup.slotsTitle')}</Text>
                <Text style={textStyles.muted}>{t('leaveMakeup.slotsSubtitle')}</Text>
              </View>
              <Pressable
                onPress={() => setSlotCredit(null)}
                accessibilityRole="button"
                accessibilityLabel={t('leaveMakeup.close')}
                hitSlop={8}
                testID="makeup-slots-close"
                style={({ pressed }) => ({
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.borderSoft,
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <Icon name="x" size={22} />
              </Pressable>
            </View>

            {bookSlot.isError ? (
              <Text style={{ color: colors.coral, fontWeight: '700' }}>
                {errorMessage(bookSlot.error) || t('leaveMakeup.bookError')}
              </Text>
            ) : null}

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 11, paddingBottom: 8 }}
            >
              {slots.isLoading ? (
                <SkeletonCards count={3} />
              ) : slots.isError ? (
                <ErrorState
                  message={errorMessage(slots.error) || undefined}
                  onRetry={() => void slots.refetch()}
                />
              ) : !slotItems.length ? (
                <EmptyState message={t('leaveMakeup.slotsEmpty')} mood="think" />
              ) : (
                slotItems.map((slot) => (
                  <SlotCard
                    key={slot.sessionId}
                    slot={slot}
                    booking={bookSlot.isPending}
                    onBook={(target) => bookSlot.mutate(target)}
                  />
                ))
              )}
            </ScrollView>

            <GhostButton
              title={t('leaveMakeup.close')}
              icon="x"
              onPress={() => setSlotCredit(null)}
              testID="makeup-slots-close-button"
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
