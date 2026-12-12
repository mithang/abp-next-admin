import { View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  IconBadge,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../../components/design/ui';
import { colors } from '../../components/design/theme';
import { Icon } from '../../components/design/Icon';
import {
  getMakeupCredits,
  getMyAttendance,
  getSessions,
  getWeekSchedule,
} from '../../features/schedule/api';
import {
  LEAVE_REQUESTS_QUERY_KEY,
  LeaveMakeupSection,
  MAKEUP_CREDITS_QUERY_KEY,
} from '../../features/schedule/LeaveMakeupSection';
import { makeupAvailableFromPayload } from '../../features/schedule/leave-makeup';
import { asArray, formatDate, idOf, pickNum, pickStr, titleOf } from '../../lib/normalize';
import type { AnyRecord } from '../../lib/normalize';

/** Giờ học từ startMinutes/endMinutes của SessionDto. */
function minutesLabel(minutes: number): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function sessionTime(s: AnyRecord, language: string): string {
  const date = pickStr(s, ['date', 'startTime', 'startsAt', 'startDate']);
  const start = minutesLabel(pickNum(s, ['startMinutes']));
  const end = minutesLabel(pickNum(s, ['endMinutes']));
  const dateText = date ? formatDate(date, language).split(' ').slice(0, 1).join(' ') : '';
  const fullDate = date ? new Date(date).toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN') : '';
  return [fullDate || dateText, start && end ? `${start}–${end}` : start].filter(Boolean).join(' · ');
}

export default function ScheduleScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const week = useQuery({ queryKey: ['ec', 'schedule-week'], queryFn: getWeekSchedule });
  const sessions = useQuery({ queryKey: ['ec', 'sessions'], queryFn: getSessions });
  const attendance = useQuery({ queryKey: ['ec', 'attendance'], queryFn: getMyAttendance });
  const makeup = useQuery({ queryKey: ['ec', 'makeup', 'summary'], queryFn: () => getMakeupCredits() });

  const sessionItems = asArray(sessions.data, 'sessions').length
    ? asArray(sessions.data, 'sessions')
    : asArray(week.data, 'sessions', 'days');
  const attendanceItems = asArray(attendance.data, 'records', 'attendance');
  // Chỉ đếm credit Available (B9 GET makeup/credits), không đếm Booked/Used/Expired.
  const makeupCount = makeupAvailableFromPayload(makeup.data);
  const presentCount = attendanceItems.filter((a) =>
    pickStr(a, ['status', 'attendanceStatus']).toLowerCase().includes('present'),
  ).length;
  const attendanceRate = attendanceItems.length
    ? Math.round((presentCount / attendanceItems.length) * 100)
    : 0;

  const statusMeta = (s: string): { label: string; color: string; icon: 'check' | 'clock' | 'x' | 'calendar' } => {
    const v = s.toLowerCase();
    if (v.includes('present') || v === '1') return { label: t('schedule.present'), color: colors.green, icon: 'check' };
    if (v.includes('late')) return { label: t('schedule.late'), color: colors.amber, icon: 'clock' };
    if (v.includes('absent') || v.includes('excused')) return { label: t('schedule.absent'), color: colors.coral, icon: 'x' };
    return { label: s, color: colors.primary, icon: 'calendar' };
  };

  return (
    <Screen
      title={t('schedule.title')}
      testID="schedule-screen"
      refreshing={sessions.isRefetching}
      onRefresh={() => {
        void sessions.refetch();
        void week.refetch();
        void attendance.refetch();
        void makeup.refetch();
        void qc.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY });
        void qc.invalidateQueries({ queryKey: MAKEUP_CREDITS_QUERY_KEY });
      }}
    >
      <FadeIn>
        <Card gradient="primary" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <IconBadge icon="calendar" gradient="violet" size={54} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                {t('schedule.makeup')}: {makeupCount}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>
                {t('social.attendanceRate')}: {attendanceRate}% · {presentCount}/{attendanceItems.length}
              </Text>
              <ProgressBar percent={attendanceRate} height={9} gradient="green" trackColor="rgba(255,255,255,0.28)" />
            </View>
          </View>
        </Card>
      </FadeIn>

      <SectionHeader title={t('schedule.week')} icon="calendar" />
      <QueryState
        isLoading={sessions.isLoading && week.isLoading}
        isError={sessions.isError && week.isError}
        error={sessions.error ?? week.error}
        isEmpty={!sessionItems.length}
        emptyMessage={t('schedule.empty')}
        emptyMood="sleep"
        onRetry={() => {
          void sessions.refetch();
          void week.refetch();
        }}
      >
        <View style={{ gap: 11 }}>
          {sessionItems.map((s, i) => {
            const status = pickStr(s, ['status']);
            const meta = status ? statusMeta(status) : null;
            const isMakeup = pickStr(s, ['isMakeup']) === 'true';
            return (
              <FadeIn key={idOf(s) || i} delay={i * 40}>
                <Card>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <View style={styles.dateBox}>
                      <Text style={styles.dateDay}>
                        {pickStr(s, ['date', 'startTime'])
                          ? new Date(pickStr(s, ['date', 'startTime'])).getDate()
                          : '—'}
                      </Text>
                      <Text style={styles.dateMonth}>
                        {pickStr(s, ['date', 'startTime'])
                          ? new Date(pickStr(s, ['date', 'startTime'])).toLocaleDateString(
                              i18n.language.startsWith('en') ? 'en-US' : 'vi-VN',
                              { month: 'short' },
                            )
                          : ''}
                      </Text>
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={textStyles.h3}>
                        {pickStr(s, ['topic', 'className', 'courseName']) ||
                          titleOf(s, `${t('schedule.week')} ${i + 1}`)}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Icon name="clock" size={15} color={colors.primary} />
                        <Text style={textStyles.muted}>{sessionTime(s, i18n.language)}</Text>
                      </View>
                      {pickStr(s, ['roomName', 'room', 'teacherName', 'teacher']) ? (
                        <Text style={textStyles.muted}>
                          {pickStr(s, ['roomName', 'room'])
                            ? `${t('schedule.room')}: ${pickStr(s, ['roomName', 'room'])}`
                            : ''}
                          {pickStr(s, ['teacherName', 'teacher'])
                            ? ` · ${t('schedule.teacher')}: ${pickStr(s, ['teacherName', 'teacher'])}`
                            : ''}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {meta ? <Chip label={meta.label} icon={meta.icon} color={meta.color} /> : null}
                        {isMakeup ? <Chip label={t('schedule.makeup')} icon="refresh" color={colors.violet} /> : null}
                      </View>
                    </View>
                  </View>
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>

      {/* B9: xin nghỉ + học bù tự chọn slot */}
      <LeaveMakeupSection sessions={sessionItems} />

      <SectionHeader title={t('schedule.attendanceHistory')} icon="check" />
      <QueryState
        isLoading={attendance.isLoading}
        isError={attendance.isError}
        error={attendance.error}
        isEmpty={!attendanceItems.length}
        emptyMessage={t('common.empty')}
        onRetry={() => void attendance.refetch()}
      >
        <View style={{ gap: 10 }}>
          {attendanceItems.map((a, i) => {
            const meta = statusMeta(pickStr(a, ['status', 'attendanceStatus'], ''));
            return (
              <Card key={idOf(a) || i} style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <View style={[styles.statusDot, { backgroundColor: meta.color }]}>
                    <Icon name={meta.icon} size={16} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14.5 }}>
                      {formatDate(pickStr(a, ['date', 'sessionDate', 'createdAt', 'startTime']), i18n.language) ||
                        titleOf(a, `#${i + 1}`)}
                    </Text>
                    {pickStr(a, ['note', 'reason']) ? (
                      <Text style={textStyles.muted}>{pickStr(a, ['note', 'reason'])}</Text>
                    ) : null}
                  </View>
                  <Chip label={meta.label} color={meta.color} />
                </View>
              </Card>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = {
  dateBox: {
    width: 56,
    minHeight: 62,
    borderRadius: 16,
    backgroundColor: colors.surface3,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 7,
  },
  dateDay: { color: colors.text, fontSize: 21, fontWeight: '900' as const, lineHeight: 23 },
  dateMonth: { color: colors.muted, fontSize: 11, fontWeight: '800' as const },
  statusDot: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
