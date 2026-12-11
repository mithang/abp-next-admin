import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot, QueryState, SectionTitle } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { createFamilyGroup, getFamilyGroups, getFamilyReport, inviteFamily } from '../features/social/api';
import { asArray, asRecord, idOf, pickNum, pickStr, titleOf } from '../lib/normalize';

export default function FamilyScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [invite, setInvite] = useState<Record<string, string>>({});
  const [reportId, setReportId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['ec', 'family'], queryFn: getFamilyGroups });
  const report = useQuery({
    queryKey: ['ec', 'family-report', reportId],
    queryFn: () => getFamilyReport(reportId ?? ''),
    enabled: Boolean(reportId),
  });
  const create = useMutation({
    mutationFn: () => createFamilyGroup(name.trim()),
    onSuccess: () => { setName(''); void qc.invalidateQueries({ queryKey: ['ec', 'family'] }); },
  });
  const inviteMut = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) => inviteFamily(id, value),
  });
  const groups = asArray(query.data, 'items', 'groups');
  const reportRows = asArray(report.data, 'items', 'members', 'children', 'rows');

  return (
    <GameScreen title={`👨‍👩‍👧 ${t('social.family')}`} testID="family-screen">
      <Mascot emoji="👨‍👩‍👧" size={56} />
      <GameCard>
        <AppInput label={t('social.createFamily')} value={name} onChangeText={setName} placeholder={t('social.familyName')} />
        <AppButton title={t('social.createFamily')} loading={create.isPending} disabled={!name.trim()} onPress={() => create.mutate()} />
        {create.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
      </GameCard>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!groups.length}
        onRetry={() => void query.refetch()}
      >
        <VStack space="md">
          {groups.map((group, i) => {
            const id = idOf(group);
            const members = asArray(group, 'members', 'children');
            return (
              <GameCard key={id || i} accent="#34D399">
                <Text className="text-base font-bold">{titleOf(group, `${t('social.family')} ${i + 1}`)}</Text>
                {members.map((m, mi) => (
                  <Text key={idOf(m) || mi} className="text-muted-foreground">
                    👤 {pickStr(m, ['name', 'studentName', 'userName'])} ⭐ {pickNum(m, ['stars'])} 🔥 {pickNum(m, ['streakDays', 'streak'])}
                  </Text>
                ))}
                <AppInput
                  label={t('social.inviteFamily')}
                  value={invite[id] ?? ''}
                  onChangeText={(v) => setInvite((s) => ({ ...s, [id]: v }))}
                  placeholder={t('social.enterCode')}
                />
                <AppButton
                  title={t('social.inviteFamily')}
                  variant="outline"
                  loading={inviteMut.isPending}
                  disabled={!(invite[id] ?? '').trim()}
                  onPress={() => inviteMut.mutate({ id, value: invite[id] ?? '' })}
                />
                <AppButton title={t('social.familyReport')} variant="outline" onPress={() => setReportId(id)} />
              </GameCard>
            );
          })}
        </VStack>
      </QueryState>
      {reportId ? (
        <VStack space="sm">
          <SectionTitle>📊 {t('social.familyReport')}</SectionTitle>
          <QueryState isLoading={report.isLoading} isError={report.isError} error={report.error} onRetry={() => void report.refetch()}>
            {reportRows.length ? (
              reportRows.map((row, i) => (
                <GameCard key={idOf(row) || i}>
                  <Text className="font-bold">{pickStr(row, ['name', 'studentName'], titleOf(row, `#${i + 1}`))}</Text>
                  <Text className="text-muted-foreground">
                    ⭐ {pickNum(row, ['stars'])} • 🔥 {pickNum(row, ['streakDays', 'streak'])} • {pickStr(row, ['progress', 'summary', 'message'])}
                  </Text>
                </GameCard>
              ))
            ) : (
              <GameCard><Text>{pickStr(asRecord(report.data), ['summary', 'message'], t('common.empty'))}</Text></GameCard>
            )}
          </QueryState>
        </VStack>
      ) : null}
    </GameScreen>
  );
}
