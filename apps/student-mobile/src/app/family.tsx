import { useState } from 'react';
import { Share, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import {
  createFamilyGroup,
  getFamilyGroups,
  getFamilyReport,
  joinFamilyGroup,
} from '../features/social/api';
import { asArray, asRecord, idOf, pickBool, pickNum, pickStr, titleOf } from '../lib/normalize';

const ROLE_LABELS: Record<number, string> = { 1: 'Owner', 2: 'Parent', 3: 'Child', 4: 'Member' };

/** Nhóm gia đình: tạo/tham gia bằng mã, thành viên, báo cáo học tập của con. */
export default function FamilyScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [reportId, setReportId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['ec', 'family'], queryFn: getFamilyGroups });
  const report = useQuery({
    queryKey: ['ec', 'family-report', reportId],
    queryFn: () => getFamilyReport(reportId ?? ''),
    enabled: Boolean(reportId),
  });
  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec', 'family'] });
  const create = useMutation({
    mutationFn: () => createFamilyGroup(name.trim()),
    onSuccess: () => {
      setName('');
      invalidate();
    },
  });
  const join = useMutation({
    mutationFn: () => joinFamilyGroup(joinCode.trim()),
    onSuccess: () => {
      setJoinCode('');
      invalidate();
    },
  });
  const groups = asArray(query.data, 'items', 'groups');
  const reportRows = asArray(report.data, 'items', 'members', 'children', 'rows');

  return (
    <Screen
      title={t('social.family')}
      subtitle={t('social.familySubtitle')}
      showBack
      testID="family-screen"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <FadeIn>
        <Card gradient="teal" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={80} mood="love" variant="teal" float />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>{t('social.family')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 19 }}>
                {t('games.familyDesc')} · {t('social.createFamilyDesc')}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip label={t('tuition.unlimitedHearts')} icon="heart" color={colors.coral} filled />
            <Chip label={t('tuition.noAds')} icon="shield" color={colors.violet} filled />
            <Chip label={t('social.parentReports')} icon="chart" color={colors.primary} filled />
          </View>
        </Card>
      </FadeIn>

      <Card>
        <Field
          label={t('social.createFamily')}
          value={name}
          onChangeText={setName}
          placeholder={t('social.familyName')}
          icon="users"
        />
        <GradientButton
          title={t('social.createFamily')}
          icon="plus"
          gradient="teal"
          loading={create.isPending}
          disabled={!name.trim()}
          onPress={() => create.mutate()}
        />
        {create.isError ? <Text style={{ color: colors.coral, fontWeight: '800' }}>{t('common.failed')}</Text> : null}
      </Card>

      <Card>
        <Field
          label={t('social.joinFamily')}
          value={joinCode}
          onChangeText={setJoinCode}
          placeholder={t('social.enterCode')}
          autoCapitalize="characters"
          icon="qr"
        />
        <GhostButton
          title={t('social.joinFamily')}
          icon="users"
          loading={join.isPending}
          disabled={!joinCode.trim()}
          onPress={() => join.mutate()}
        />
        {join.isSuccess ? (
          <Text style={{ color: colors.green, fontWeight: '900' }}>{t('common.success')}</Text>
        ) : null}
        {join.isError ? <Text style={{ color: colors.coral, fontWeight: '800' }}>{t('common.failed')}</Text> : null}
      </Card>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!groups.length}
        emptyMessage={t('common.empty')}
        emptyMood="think"
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 13 }}>
          {groups.map((group, i) => {
            const id = idOf(group);
            const members = asArray(group, 'members', 'children');
            const inviteCode = pickStr(group, ['inviteCode', 'code']);
            return (
              <FadeIn key={id || i} delay={i * 50}>
                <Card accent="rgba(45,212,191,0.5)">
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                    <Avatar name={titleOf(group, 'F')} size={48} gradient="teal" />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={textStyles.h3}>{titleOf(group, `${t('social.family')} ${i + 1}`)}</Text>
                      <Text style={textStyles.muted}>
                        {members.length} {t('social.familyMembers').toLowerCase()}
                      </Text>
                    </View>
                  </View>

                  {members.map((m, mi) => {
                    const memberName = pickStr(m, ['displayName', 'name', 'studentName', 'userName'], `#${mi + 1}`);
                    const role = pickNum(m, ['role']);
                    return (
                      <View key={idOf(m) || mi} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                        <Avatar name={memberName} size={40} gradient={mi % 2 ? 'violet' : 'primary'} />
                        <Text style={[textStyles.body, { flex: 1, fontWeight: '800' }]}>{memberName}</Text>
                        {role ? <Chip label={ROLE_LABELS[role] ?? `${role}`} color={colors.teal} /> : null}
                      </View>
                    );
                  })}

                  {inviteCode ? (
                    <View style={styles.codeBox}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.codeLabel}>{t('social.familyInviteCode').toUpperCase()}</Text>
                        <Text selectable style={styles.codeText}>{inviteCode}</Text>
                      </View>
                      <GhostButton
                        title={t('common.copy')}
                        icon="send"
                        onPress={() =>
                          void Share.share({
                            message: `${t('social.family')} · ${t('social.familyInviteCode')}: ${inviteCode}`,
                          }).catch(() => undefined)
                        }
                      />
                    </View>
                  ) : null}

                  <GhostButton
                    title={t('social.familyReport')}
                    icon="chart"
                    onPress={() => setReportId(reportId === id ? null : id)}
                  />
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>

      {reportId ? (
        <>
          <SectionHeader title={t('social.familyReport')} icon="chart" />
          <QueryState
            isLoading={report.isLoading}
            isError={report.isError}
            error={report.error}
            onRetry={() => void report.refetch()}
          >
            {reportRows.length ? (
              <View style={{ gap: 11 }}>
                {reportRows.map((row, i) => {
                  const childName = pickStr(row, ['displayName', 'name', 'studentName'], titleOf(row, `#${i + 1}`));
                  const today = pickNum(row, ['questionsToday']);
                  const correctToday = pickNum(row, ['correctToday']);
                  const accuracy = today ? Math.round((correctToday / today) * 100) : 0;
                  return (
                    <Card key={idOf(row) || i}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                        <Avatar name={childName} size={46} gradient="amber" />
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text style={textStyles.h3}>{childName}</Text>
                          <Text style={textStyles.muted}>
                            {t('home.level')} {pickNum(row, ['level'], 1)} · {pickNum(row, ['totalStars'])}{' '}
                            {t('home.stars')} · {pickNum(row, ['currentStreak'])} {t('home.streak')}
                          </Text>
                        </View>
                        {pickBool(row, ['checkedInToday']) ? (
                          <Chip label={t('home.checkedIn')} icon="check" color={colors.green} filled />
                        ) : null}
                      </View>
                      <ProgressBar percent={accuracy} gradient="green" />
                      <Text style={textStyles.small}>
                        {t('common.today')}: {correctToday}/{today} · {accuracy}% ·{' '}
                        {pickNum(row, ['questionsThisWeek'])} {t('study.totalQuestions').toLowerCase()}
                        {pickStr(row, ['weakestSkillTag'])
                          ? ` · ${t('common.weakness')}: ${pickStr(row, ['weakestSkillTag'])}`
                          : ''}
                      </Text>
                    </Card>
                  );
                })}
              </View>
            ) : (
              <Card>
                <Text style={textStyles.muted}>
                  {pickStr(asRecord(report.data), ['summary', 'message'], t('common.empty'))}
                </Text>
              </Card>
            )}
          </QueryState>
        </>
      ) : null}
    </Screen>
  );
}

const styles = {
  codeBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    backgroundColor: 'rgba(6,10,24,0.55)',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 13,
  },
  codeLabel: { color: colors.muted, fontSize: 10.5, fontWeight: '900' as const, letterSpacing: 1 },
  codeText: { color: colors.text, fontSize: 20, fontWeight: '900' as const, letterSpacing: 2 },
};
