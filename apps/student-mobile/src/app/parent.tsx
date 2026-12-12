import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  MenuRow,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Mascot } from '../components/design/Mascot';
import { getParentChildren, getParentDashboard, getParentReports } from '../features/home/api';
import { RENEWALS_QUERY_KEY, RenewalReminderSection } from '../features/finance/RenewalCards';
import {
  PERIODIC_REPORTS_QUERY_KEY,
  PeriodicReportsSection,
} from '../features/parent/PeriodicReports';
import {
  CERTIFICATES_QUERY_KEY,
  CertificatesTranscriptSection,
  TRANSCRIPT_QUERY_KEY,
} from '../features/parent/CertificatesTranscript';
import { asArray, asRecord, formatDate, formatMoney, idOf, pickNum, pickStr, titleOf } from '../lib/normalize';

/** Góc phụ huynh: con liên kết, báo cáo chuyên cần/bài tập/năng lực/học phí. */
export default function ParentScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const dashboard = useQuery({ queryKey: ['ec', 'parent-dashboard'], queryFn: getParentDashboard });
  const children = useQuery({ queryKey: ['ec', 'parent-children'], queryFn: getParentChildren });
  const reports = useQuery({ queryKey: ['ec', 'parent-reports'], queryFn: getParentReports });

  const dash = asRecord(dashboard.data);
  const childItems = asArray(children.data, 'items', 'children').length
    ? asArray(children.data, 'items', 'children')
    : asArray(dash, 'children');
  const reportItems = asArray(reports.data, 'items', 'reports');
  const upcoming = asArray(dash, 'upcomingSessions');
  const outstanding = asArray(dash, 'outstandingInvoices');

  return (
    <Screen
      title={t('social.parentTitle')}
      subtitle={t('social.parentReports')}
      showBack
      testID="parent-screen"
      refreshing={dashboard.isRefetching}
      onRefresh={() => {
        void dashboard.refetch();
        void children.refetch();
        void reports.refetch();
        void qc.invalidateQueries({ queryKey: RENEWALS_QUERY_KEY });
        void qc.invalidateQueries({ queryKey: PERIODIC_REPORTS_QUERY_KEY });
        void qc.invalidateQueries({ queryKey: CERTIFICATES_QUERY_KEY });
        void qc.invalidateQueries({ queryKey: TRANSCRIPT_QUERY_KEY });
      }}
    >
      <FadeIn>
        <Card gradient="violet" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={80} mood="love" variant="violet" float />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>{t('social.parentTitle')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 19 }}>
                {t('social.parentReports')} · {t('social.attendanceRate')} · {t('tuition.title')}
              </Text>
            </View>
          </View>
        </Card>
      </FadeIn>

      {/* Nhắc tái đăng ký/gia hạn của các con (tự ẩn khi không có) */}
      <RenewalReminderSection context="parent" />

      <SectionHeader title={t('social.parentChildren')} icon="users" />
      <QueryState
        isLoading={children.isLoading && dashboard.isLoading}
        isError={children.isError && dashboard.isError}
        error={children.error ?? dashboard.error}
        isEmpty={!childItems.length}
        emptyMessage={t('social.noChildren')}
        emptyMood="think"
        onRetry={() => {
          void children.refetch();
          void dashboard.refetch();
        }}
      >
        <View style={{ gap: 11 }}>
          {childItems.map((child, i) => {
            const name =
              [pickStr(child, ['firstName', 'name']), pickStr(child, ['lastName', 'surname'])]
                .filter(Boolean)
                .join(' ') || titleOf(child, `#${i + 1}`);
            return (
              <Card key={idOf(child) || i}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar name={name} size={50} gradient="amber" />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={textStyles.h3}>{name}</Text>
                    <Text style={textStyles.muted}>
                      {pickStr(child, ['code', 'studentCode', 'cefrLevel', 'level'])}
                      {pickStr(child, ['className']) ? ` · ${pickStr(child, ['className'])}` : ''}
                    </Text>
                  </View>
                  {pickStr(child, ['cefrLevel']) ? (
                    <Chip label={pickStr(child, ['cefrLevel'])} color={colors.primary} filled />
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      </QueryState>

      {/* Báo cáo tuần/tháng từng con + chia sẻ Zalo (B7) */}
      <PeriodicReportsSection />

      {/* Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ (B10) */}
      <CertificatesTranscriptSection />

      <SectionHeader title={t('social.parentReports')} icon="chart" />
      <QueryState
        isLoading={reports.isLoading}
        isError={reports.isError}
        error={reports.error}
        isEmpty={!reportItems.length}
        emptyMessage={t('common.empty')}
        onRetry={() => void reports.refetch()}
      >
        <View style={{ gap: 11 }}>
          {reportItems.map((report, i) => {
            const student = asRecord(report.student);
            const name = titleOf(student, titleOf(report, `#${i + 1}`));
            const attendanceRate = pickNum(report, ['attendanceRate']);
            const ratePercent = attendanceRate <= 1 ? attendanceRate * 100 : attendanceRate;
            const homeworkDone = pickNum(report, ['homeworkSubmitted']);
            const homeworkTotal = pickNum(report, ['homeworkTotal']);
            const mastery = asArray(report, 'mastery');
            return (
              <Card key={idOf(report) || i}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <Avatar name={name} size={46} gradient="primary" />
                  <Text style={[textStyles.h3, { flex: 1 }]}>{name}</Text>
                  {pickNum(report, ['outstandingAmount']) > 0 ? (
                    <Chip
                      label={`${t('social.outstanding')}: ${formatMoney(pickNum(report, ['outstandingAmount']), i18n.language)}`}
                      icon="wallet"
                      color={colors.coral}
                    />
                  ) : null}
                </View>
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={textStyles.muted}>{t('social.attendanceRate')}</Text>
                    <Text style={{ color: colors.text, fontWeight: '900' }}>
                      {Math.round(ratePercent)}% · {pickNum(report, ['presentCount'])}/
                      {pickNum(report, ['presentCount']) + pickNum(report, ['absentCount'])}
                    </Text>
                  </View>
                  <ProgressBar percent={ratePercent} gradient="green" />
                </View>
                {homeworkTotal ? (
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={textStyles.muted}>{t('social.homeworkProgress')}</Text>
                      <Text style={{ color: colors.text, fontWeight: '900' }}>
                        {homeworkDone}/{homeworkTotal}
                      </Text>
                    </View>
                    <ProgressBar percent={(homeworkDone / homeworkTotal) * 100} gradient="amber" />
                  </View>
                ) : null}
                {mastery.slice(0, 4).map((m, mi) => (
                  <View key={mi} style={{ gap: 5 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={textStyles.muted}>
                        {pickStr(m, ['skill', 'topic'])} {pickStr(m, ['cefrLevel'])}
                      </Text>
                      <Text style={{ color: colors.text, fontWeight: '800' }}>
                        {Math.round(pickNum(m, ['score']) <= 1 ? pickNum(m, ['score']) * 100 : pickNum(m, ['score']))}%
                      </Text>
                    </View>
                    <ProgressBar
                      percent={pickNum(m, ['score']) <= 1 ? pickNum(m, ['score']) * 100 : pickNum(m, ['score'])}
                      height={8}
                      gradient="violet"
                    />
                  </View>
                ))}
              </Card>
            );
          })}
        </View>
      </QueryState>

      {upcoming.length ? (
        <>
          <SectionHeader title={t('home.upcomingClass')} icon="calendar" />
          {upcoming.slice(0, 3).map((s, i) => (
            <MenuRow
              key={idOf(s) || i}
              icon="calendar"
              gradient="primary"
              title={pickStr(s, ['topic', 'className', 'title'], t('home.upcomingClass'))}
              subtitle={formatDate(pickStr(s, ['date', 'startTime']), i18n.language)}
              onPress={() => router.push('/(tabs)/schedule' as never)}
            />
          ))}
        </>
      ) : null}

      {outstanding.length ? (
        <>
          <SectionHeader title={t('social.outstanding')} icon="wallet" />
          {outstanding.slice(0, 3).map((inv, i) => (
            <MenuRow
              key={idOf(inv) || i}
              icon="wallet"
              gradient="coral"
              title={pickStr(inv, ['code', 'invoiceCode'], `#${i + 1}`)}
              subtitle={formatMoney(pickNum(inv, ['amount', 'remainingAmount']), i18n.language)}
              onPress={() => router.push('/tuition' as never)}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
