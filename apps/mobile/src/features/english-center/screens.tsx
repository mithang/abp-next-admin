/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { AppBadge } from '../../components/ui/AppBadge';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { AppRowCard } from '../../components/ui/AppRowCard';
import { AppScreen } from '../../components/ui/AppScreen';
import { AppEmptyState, AppErrorState, AppLoading } from '../../components/ui/AppStates';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  ATTENDANCE_STATUSES, LEAD_STAGES, attendanceOfSession, createLead, dashboardAdmin,
  displayValue, ecList, formatDateTime, markAttendance, moveLeadStage,
  reportsAtRisk, reportsOverview, weekSchedule, type EcRecord,
} from './api';
import { useEcT } from './i18n';

function errText(e: any, fallback: string) {
  return e?.message ?? fallback;
}
function DataLines({ data }: { data: any }) {
  const t = useEcT();
  if (!data || (Array.isArray(data) && !data.length)) return <AppEmptyState message={t('empty')} />;
  if (Array.isArray(data)) {
    return (
      <VStack space="sm">
        {data.slice(0, 50).map((r, i) => (
          <AppRowCard key={r?.id ?? i}>
            <Text>{displayValue(r?.className ?? r?.name ?? r?.fullName ?? r?.studentName ?? r?.title)}</Text>
            <Text>{formatDateTime(r?.startTime ?? r?.scheduledAt ?? r?.date)}</Text>
            {r?.status || r?.stage ? <AppBadge label={displayValue(r.status ?? r.stage)} /> : null}
          </AppRowCard>
        ))}
      </VStack>
    );
  }
  const entries = Object.entries(data).filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v));
  const arrays = Object.entries(data).filter(([, v]) => Array.isArray(v));
  return (
    <VStack space="sm">
      {entries.map(([k, v]) => (
        <AppRowCard key={k}><Text>{k}: {displayValue(v)}</Text></AppRowCard>
      ))}
      {arrays.map(([k, v]: [string, any]) => (
        <VStack key={k} space="xs">
          <Text>{k} ({v.length})</Text>
          <DataLines data={v} />
        </VStack>
      ))}
      {!entries.length && !arrays.length ? <AppEmptyState message={t('empty')} /> : null}
    </VStack>
  );
}

export function EcHubScreen() {
  const t = useEcT(); const router = useRouter();
  const q = useQuery({ queryKey: ['ec-dashboard'], queryFn: dashboardAdmin });
  const entries = [
    { route: '/english-center/attendance', title: t('attendance') },
    { route: '/english-center/schedule', title: t('schedule') },
    { route: '/english-center/leads', title: t('leads') },
    { route: '/english-center/reports', title: t('reports') },
  ] as const;
  return (
    <AppScreen scrollable title={t('hub')} subtitle={t('hubDesc')}>
      <VStack space="sm">
        {entries.map((e) => (
          <AppRowCard key={e.route} onPress={() => router.push(e.route as any)}>
            <Text>{e.title}</Text>
          </AppRowCard>
        ))}
      </VStack>
      {q.isLoading ? <AppLoading /> : q.isError
        ? <AppErrorState message={errText(q.error, t('error'))} onRetry={() => q.refetch()} />
        : <DataLines data={q.data} />}
    </AppScreen>
  );
}

export function EcAttendanceScreen() {
  const t = useEcT();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [savedMsg, setSavedMsg] = useState('');
  const sessions = useQuery({ queryKey: ['ec-sessions'], queryFn: () => ecList('sessions', { maxResultCount: 50 }) });
  const roster = useQuery({
    queryKey: ['ec-attendance', sessionId], enabled: Boolean(sessionId),
    queryFn: async () => {
      const res = await attendanceOfSession(sessionId!);
      if (res.items.length) return res.items;
      const students = await ecList('students', { maxResultCount: 100 });
      return students.items.map((s) => ({ studentId: s.id, studentName: s.fullName ?? s.name, status: 'Present' }));
    },
  });
  const save = useMutation({
    mutationFn: () => markAttendance(sessionId!, (roster.data ?? []).map((r: EcRecord) => ({
      studentId: r.studentId ?? r.id,
      status: statuses[r.studentId ?? r.id ?? ''] ?? r.status ?? r.attendanceStatus ?? 'Present',
    }))),
    onSuccess: () => setSavedMsg(t('saved')),
  });
  const label: Record<string, string> = { Present: t('present'), Absent: t('absent'), Late: t('late'), Excused: t('excused') };
  return (
    <AppScreen scrollable title={t('attendance')} subtitle={t('selectSession')}>
      {sessions.isLoading ? <AppLoading /> : sessions.isError
        ? <AppErrorState message={errText(sessions.error, t('error'))} onRetry={() => sessions.refetch()} />
        : (
          <VStack space="sm">
            {(sessions.data?.items ?? []).map((s) => (
              <AppRowCard key={s.id} onPress={() => { setSessionId(s.id!); setSavedMsg(''); }}>
                <Text>{displayValue(s.className ?? s.name)} — {formatDateTime(s.startTime)}</Text>
                {sessionId === s.id ? <AppBadge label="✓" /> : null}
              </AppRowCard>
            ))}
            {!sessions.data?.items.length ? <AppEmptyState message={t('empty')} /> : null}
          </VStack>
        )}
      {sessionId ? (
        roster.isLoading ? <AppLoading /> : roster.isError
          ? <AppErrorState message={errText(roster.error, t('error'))} onRetry={() => roster.refetch()} />
          : (
            <VStack space="sm">
              {(roster.data ?? []).map((r: EcRecord) => {
                const sid = r.studentId ?? r.id ?? '';
                const current = statuses[sid] ?? r.status ?? r.attendanceStatus ?? 'Present';
                return (
                  <AppRowCard key={sid}>
                    <Text>{displayValue(r.studentName ?? r.fullName ?? r.name)}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {ATTENDANCE_STATUSES.map((s) => (
                        <AppButton key={s} title={label[s]} variant={current === s ? 'solid' : 'outline'}
                          onPress={() => setStatuses((p) => ({ ...p, [sid]: s }))} />
                      ))}
                    </View>
                  </AppRowCard>
                );
              })}
              {!roster.data?.length ? <AppEmptyState message={t('empty')} /> : null}
              {savedMsg ? <Text>{savedMsg}</Text> : null}
              {save.isError ? <Text>{errText(save.error, t('error'))}</Text> : null}
              <AppButton title={t('save')} loading={save.isPending} disabled={!roster.data?.length}
                onPress={() => save.mutate()} />
            </VStack>
          )
      ) : null}
    </AppScreen>
  );
}

export function EcScheduleScreen() {
  const t = useEcT();
  const q = useQuery({
    queryKey: ['ec-schedule-week'],
    queryFn: async () => {
      try { return await weekSchedule(); }
      catch { return (await ecList('sessions', { maxResultCount: 100 })).items; }
    },
  });
  return (
    <AppScreen scrollable title={t('schedule')}>
      {q.isLoading ? <AppLoading /> : q.isError
        ? <AppErrorState message={errText(q.error, t('error'))} onRetry={() => q.refetch()} />
        : <DataLines data={Array.isArray(q.data) ? q.data : (q.data?.items ?? q.data)} />}
    </AppScreen>
  );
}

export function EcLeadsScreen() {
  const t = useEcT(); const qc = useQueryClient();
  const [fullName, setFullName] = useState(''); const [phone, setPhone] = useState('');
  const q = useQuery({ queryKey: ['ec-leads'], queryFn: () => ecList('leads', { maxResultCount: 100 }) });
  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => moveLeadStage(id, stage),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ec-leads'] }),
  });
  const create = useMutation({
    mutationFn: () => createLead({ fullName, phoneNumber: phone, stage: 'New', status: 'New' }),
    onSuccess: () => { setFullName(''); setPhone(''); qc.invalidateQueries({ queryKey: ['ec-leads'] }); },
  });
  const stageOf = (l: EcRecord) => l.stage ?? l.status ?? 'New';
  return (
    <AppScreen scrollable title={t('leads')}>
      <VStack space="sm">
        <AppInput label={t('fullName')} value={fullName} onChangeText={setFullName} />
        <AppInput label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <AppButton title={t('createLead')} loading={create.isPending} disabled={!fullName.trim()}
          onPress={() => create.mutate()} />
        {create.isError ? <Text>{errText(create.error, t('error'))}</Text> : null}
      </VStack>
      {q.isLoading ? <AppLoading /> : q.isError
        ? <AppErrorState message={errText(q.error, t('error'))} onRetry={() => q.refetch()} />
        : (
          <VStack space="sm">
            {(q.data?.items ?? []).map((l) => {
              const idx = LEAD_STAGES.indexOf(stageOf(l));
              const next = LEAD_STAGES[Math.min(idx + 1, LEAD_STAGES.length - 1)];
              return (
                <AppRowCard key={l.id}>
                  <Text>{displayValue(l.fullName ?? l.name)}</Text>
                  <Text>{displayValue(l.phoneNumber ?? l.phone)}</Text>
                  <AppBadge label={stageOf(l)} />
                  {idx >= 0 && idx < LEAD_STAGES.length - 1 ? (
                    <AppButton title={`${t('nextStage')}: ${next}`} variant="outline" loading={move.isPending}
                      onPress={() => move.mutate({ id: l.id!, stage: next })} />
                  ) : null}
                </AppRowCard>
              );
            })}
            {!q.data?.items.length ? <AppEmptyState message={t('empty')} /> : null}
          </VStack>
        )}
    </AppScreen>
  );
}

export function EcReportsScreen() {
  const t = useEcT();
  const overview = useQuery({ queryKey: ['ec-reports-overview'], queryFn: reportsOverview });
  const atRisk = useQuery({ queryKey: ['ec-reports-at-risk'], queryFn: reportsAtRisk });
  return (
    <AppScreen scrollable title={t('reports')}>
      <Text>{t('overview')}</Text>
      {overview.isLoading ? <AppLoading /> : overview.isError
        ? <AppErrorState message={errText(overview.error, t('error'))} onRetry={() => overview.refetch()} />
        : <DataLines data={overview.data} />}
      <Text>{t('atRisk')}</Text>
      {atRisk.isLoading ? <AppLoading /> : atRisk.isError
        ? <AppErrorState message={errText(atRisk.error, t('error'))} onRetry={() => atRisk.refetch()} />
        : <DataLines data={Array.isArray(atRisk.data) ? atRisk.data : (atRisk.data?.items ?? atRisk.data)} />}
    </AppScreen>
  );
}
