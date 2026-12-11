import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, QueryState, SectionTitle } from '../../components/game-ui';
import { getMakeupCredits, getMyAttendance, getSessions, getWeekSchedule } from '../../features/schedule/api';
import { asArray, formatDate, idOf, pickNum, pickStr, titleOf } from '../../lib/normalize';

export default function ScheduleScreen() {
  const { t, i18n } = useTranslation();
  const week = useQuery({ queryKey: ['ec', 'schedule-week'], queryFn: getWeekSchedule });
  const sessions = useQuery({ queryKey: ['ec', 'sessions'], queryFn: getSessions });
  const attendance = useQuery({ queryKey: ['ec', 'attendance'], queryFn: getMyAttendance });
  const makeup = useQuery({ queryKey: ['ec', 'makeup'], queryFn: getMakeupCredits });

  const sessionItems = asArray(sessions.data, 'sessions').length
    ? asArray(sessions.data, 'sessions')
    : asArray(week.data, 'sessions', 'days');
  const attendanceItems = asArray(attendance.data, 'records', 'attendance');
  const makeupCount =
    pickNum((makeup.data ?? {}) as Record<string, unknown>, ['credits', 'balance', 'count', 'remaining']) ||
    asArray(makeup.data).length;

  const statusLabel = (s: string) => {
    const v = s.toLowerCase();
    if (v.includes('present') || v === '1') return `✅ ${t('schedule.present')}`;
    if (v.includes('late')) return `⏰ ${t('schedule.late')}`;
    if (v.includes('absent') || v.includes('excused')) return `❌ ${t('schedule.absent')}`;
    return s;
  };

  return (
    <GameScreen title={`📅 ${t('schedule.title')}`} testID="schedule-screen">
      <GameCard accent="#38BDF8">
        <Text className="text-base font-bold">🎟️ {t('schedule.makeup')}: {makeupCount}</Text>
      </GameCard>
      <SectionTitle>{t('schedule.week')}</SectionTitle>
      <QueryState
        isLoading={sessions.isLoading && week.isLoading}
        isError={sessions.isError && week.isError}
        error={sessions.error ?? week.error}
        isEmpty={!sessionItems.length}
        emptyMessage={t('schedule.empty')}
        onRetry={() => { void sessions.refetch(); void week.refetch(); }}
      >
        <VStack space="sm">
          {sessionItems.map((s, i) => (
            <GameCard key={idOf(s) || i}>
              <Text className="text-base font-bold">
                {titleOf(s, pickStr(s, ['className', 'courseName'], `#${i + 1}`))}
              </Text>
              <Text className="text-muted-foreground">
                🕐 {formatDate(pickStr(s, ['startTime', 'startsAt', 'startDate', 'date']), i18n.language)}
                {pickStr(s, ['endTime', 'endsAt']) ? ` – ${formatDate(pickStr(s, ['endTime', 'endsAt']), i18n.language)}` : ''}
              </Text>
              {pickStr(s, ['roomName', 'room', 'teacherName', 'teacher']) ? (
                <Text className="text-muted-foreground">
                  📍 {pickStr(s, ['roomName', 'room'])} {pickStr(s, ['teacherName', 'teacher']) ? `• 👩‍🏫 ${pickStr(s, ['teacherName', 'teacher'])}` : ''}
                </Text>
              ) : null}
              {pickStr(s, ['status']) ? <Text>{statusLabel(pickStr(s, ['status']))}</Text> : null}
            </GameCard>
          ))}
        </VStack>
      </QueryState>
      <SectionTitle>{t('schedule.attendance')}</SectionTitle>
      <QueryState
        isLoading={attendance.isLoading}
        isError={attendance.isError}
        error={attendance.error}
        isEmpty={!attendanceItems.length}
        emptyMessage={t('common.empty')}
        onRetry={() => void attendance.refetch()}
      >
        <VStack space="sm">
          {attendanceItems.map((a, i) => (
            <GameCard key={idOf(a) || i}>
              <Text className="font-semibold">
                {formatDate(pickStr(a, ['date', 'sessionDate', 'createdAt', 'startTime']), i18n.language) || titleOf(a, `#${i + 1}`)}
              </Text>
              <Text>{statusLabel(pickStr(a, ['status', 'attendanceStatus'], ''))}</Text>
              {pickStr(a, ['note', 'reason']) ? <Text className="text-muted-foreground">{pickStr(a, ['note', 'reason'])}</Text> : null}
            </GameCard>
          ))}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
