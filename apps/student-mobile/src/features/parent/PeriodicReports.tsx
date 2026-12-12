import { useState } from 'react';
import { Share, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GradientButton,
  ProgressBar,
  QueryState,
  SectionHeader,
  Segmented,
  textStyles,
} from '../../components/design/ui';
import { Icon, type IconName } from '../../components/design/Icon';
import { colors, type GradientName } from '../../components/design/theme';
import { formatDate, formatMoney } from '../../lib/normalize';
import { getParentPeriodicReports } from './api';
import {
  buildShareText,
  formatPeriodRange,
  formatScore,
  localizedList,
  localizedSummary,
  parsePeriodicReports,
  type PeriodicReport,
  type ReportPeriod,
  type SkillPoint,
} from './periodic-report';

export const PERIODIC_REPORTS_QUERY_KEY = ['ec', 'parent-periodic-reports'] as const;

/**
 * Báo cáo tuần/tháng cho phụ huynh (B7): toggle Tuần/Tháng, thẻ từng con
 * (chuyên cần, bài tập, câu đúng, XP/sao, điểm mạnh/yếu, nhận xét giáo viên,
 * nổi bật/lưu ý/gợi ý, nợ học phí + buổi còn lại) và nút Chia sẻ qua share
 * sheet (Zalo…) bằng shareTextVi backend soạn sẵn.
 */
export function PeriodicReportsSection() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const query = useQuery({
    queryKey: [...PERIODIC_REPORTS_QUERY_KEY, period],
    queryFn: () => getParentPeriodicReports(period),
  });
  const reports = query.isSuccess ? parsePeriodicReports(query.data) : [];

  return (
    <View testID="periodic-reports-section" style={{ gap: 12 }}>
      <SectionHeader title={t('periodic.title')} icon="chart" />
      <Segmented<ReportPeriod>
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'week', label: t('periodic.week'), icon: 'calendar' },
          { value: 'month', label: t('periodic.month'), icon: 'chart' },
        ]}
      />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!reports.length}
        emptyMessage={t('periodic.empty')}
        emptyMood="think"
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 11 }}>
          {reports.map((report, i) => (
            <FadeIn key={report.key} delay={i * 60}>
              <PeriodicReportCard report={report} />
            </FadeIn>
          ))}
        </View>
      </QueryState>
    </View>
  );
}

function StatBox({
  icon,
  value,
  label,
  color,
}: {
  icon: IconName;
  value: string;
  label: string;
  color: string;
}) {
  return (
    <View
      style={{
        flexBasis: '31%',
        flexGrow: 1,
        backgroundColor: colors.surface2,
        borderColor: colors.borderSoft,
        borderWidth: 1,
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 8,
        alignItems: 'center',
        gap: 2,
      }}
    >
      <Icon name={icon} size={18} color={color} filled />
      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>{value}</Text>
      <Text style={{ color: colors.muted, fontSize: 11.5, textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

function MetricBar({
  label,
  valueLabel,
  percent,
  gradient,
}: {
  label: string;
  valueLabel: string;
  percent: number;
  gradient: GradientName;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={textStyles.muted}>{label}</Text>
        <Text style={{ color: colors.text, fontWeight: '900' }}>{valueLabel}</Text>
      </View>
      <ProgressBar percent={percent} gradient={gradient} />
    </View>
  );
}

function BulletList({
  title,
  icon,
  color,
  items,
}: {
  title: string;
  icon: IconName;
  color: string;
  items: string[];
}) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={16} color={color} filled />
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{title}</Text>
      </View>
      {items.map((item, i) => (
        <Text key={i} style={[textStyles.muted, { paddingLeft: 22 }]}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

function SkillChips({
  title,
  icon,
  color,
  items,
}: {
  title: string;
  icon: IconName;
  color: string;
  items: SkillPoint[];
}) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={16} color={color} filled />
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{title}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {items.map((item, i) => (
          <Chip
            key={`${item.label}-${i}`}
            label={
              item.scorePercent !== null ? `${item.label} · ${item.scorePercent}%` : item.label
            }
            color={color}
          />
        ))}
      </View>
    </View>
  );
}

function PeriodicReportCard({ report }: { report: PeriodicReport }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const summary = localizedSummary(report, language);
  const range = formatPeriodRange(report.periodStart, report.periodEnd, language);
  const att = report.attendance;
  const hw = report.homework;
  const learning = report.learning;
  const nextSession = report.upcomingSessions[0];

  const share = () => {
    const message = buildShareText(report, language, {
      title: t('periodic.title'),
      attendance: t('social.attendanceRate'),
      homework: t('social.homeworkProgress'),
      correctRate: t('periodic.correctRate'),
      xp: t('periodic.xp'),
      stars: t('periodic.stars'),
    });
    void Share.share({ title: t('periodic.title'), message }).catch(() => undefined);
  };

  return (
    <Card testID={`periodic-report-${report.studentId || report.key}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <Avatar name={report.studentName} size={46} gradient="violet" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={textStyles.h3}>{report.studentName}</Text>
          {report.studentMeta ? <Text style={textStyles.small}>{report.studentMeta}</Text> : null}
        </View>
        {range ? <Chip label={range} icon="calendar" color={colors.primary} /> : null}
      </View>

      {summary ? <Text style={textStyles.body}>{summary}</Text> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <StatBox
          icon="check"
          color={colors.green}
          value={att.ratePercent !== null ? `${att.ratePercent}%` : '—'}
          label={t('social.attendanceRate')}
        />
        <StatBox
          icon="notebook"
          color={colors.amber}
          value={hw.total > 0 ? `${hw.submitted}/${hw.total}` : '—'}
          label={t('social.homeworkProgress')}
        />
        <StatBox
          icon="target"
          color={colors.primary}
          value={learning.correctRatePercent !== null ? `${learning.correctRatePercent}%` : '—'}
          label={t('periodic.correctRate')}
        />
        <StatBox
          icon="bolt"
          color={colors.violet}
          value={String(learning.xpEarned)}
          label={t('periodic.xp')}
        />
        <StatBox
          icon="star"
          color={colors.star}
          value={String(learning.starsEarned)}
          label={t('periodic.stars')}
        />
        <StatBox
          icon="book"
          color={colors.teal}
          value={String(learning.attemptsCompleted)}
          label={t('periodic.attempts')}
        />
      </View>

      {att.ratePercent !== null ? (
        <MetricBar
          label={t('social.attendanceRate')}
          valueLabel={`${att.ratePercent}% · ${att.present + att.late + att.online}/${att.total}`}
          percent={att.ratePercent}
          gradient="green"
        />
      ) : null}
      {att.total > 0 ? (
        <Text style={textStyles.small}>
          {t('periodic.present')} {att.present} · {t('periodic.late')} {att.late} ·{' '}
          {t('periodic.online')} {att.online} · {t('periodic.absentExcused')} {att.absentExcused} ·{' '}
          {t('periodic.absentUnexcused')} {att.absentUnexcused}
        </Text>
      ) : null}

      {hw.total > 0 && hw.ratePercent !== null ? (
        <MetricBar
          label={t('social.homeworkProgress')}
          valueLabel={`${hw.submitted}/${hw.total} · ${hw.ratePercent}%${
            hw.averageScore !== null
              ? ` · ${t('periodic.homeworkAvg')} ${formatScore(hw.averageScore)}`
              : ''
          }`}
          percent={hw.ratePercent}
          gradient="amber"
        />
      ) : null}

      {learning.questionsAnswered > 0 && learning.correctRatePercent !== null ? (
        <MetricBar
          label={t('periodic.correctRate')}
          valueLabel={`${learning.correctCount}/${learning.questionsAnswered} · ${learning.correctRatePercent}%`}
          percent={learning.correctRatePercent}
          gradient="primary"
        />
      ) : null}

      {report.mastery
        .slice(0, 4)
        .map((m, i) =>
          m.scorePercent !== null ? (
            <MetricBar
              key={`${m.label}-${i}`}
              label={m.label}
              valueLabel={`${m.scorePercent}%`}
              percent={m.scorePercent}
              gradient="violet"
            />
          ) : null,
        )}

      <SkillChips
        title={t('periodic.strengths')}
        icon="sparkles"
        color={colors.green}
        items={report.strengths}
      />
      <SkillChips
        title={t('periodic.weaknesses')}
        icon="alert"
        color={colors.coral}
        items={report.weaknesses}
      />

      {report.teacherComments.length ? (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="message" size={16} color={colors.primary} filled />
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
              {t('periodic.teacherComments')}
            </Text>
          </View>
          {report.teacherComments.map((comment, i) => (
            <View
              key={i}
              style={{
                backgroundColor: colors.surface2,
                borderRadius: 12,
                padding: 11,
                gap: 3,
              }}
            >
              <Text style={textStyles.body}>{comment.text}</Text>
              {comment.source || comment.date ? (
                <Text style={textStyles.small}>
                  {[comment.source, comment.date ? formatDate(comment.date, language) : '']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <BulletList
        title={t('periodic.highlights')}
        icon="trophy"
        color={colors.amber}
        items={localizedList(report.highlightsVi, report.highlightsEn, language)}
      />
      <BulletList
        title={t('periodic.concerns')}
        icon="alert"
        color={colors.coral}
        items={localizedList(report.concernsVi, report.concernsEn, language)}
      />
      <BulletList
        title={t('periodic.recommendations')}
        icon="target"
        color={colors.teal}
        items={localizedList(report.recommendationsVi, report.recommendationsEn, language)}
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {report.outstandingAmount > 0 ? (
          <Chip
            label={`${t('social.outstanding')}: ${formatMoney(report.outstandingAmount, language)}`}
            icon="wallet"
            color={colors.coral}
          />
        ) : (
          <Chip label={t('periodic.noOutstanding')} icon="check" color={colors.green} />
        )}
        {report.remainingSessions !== null ? (
          <Chip
            label={t('periodic.remainingSessions', { count: report.remainingSessions })}
            icon="calendar"
            color={colors.primary}
          />
        ) : null}
        {nextSession ? (
          <Chip
            label={`${t('periodic.nextSession')}: ${[nextSession.title, nextSession.date ? formatDate(nextSession.date, language) : ''].filter(Boolean).join(' · ')}`}
            icon="clock"
            color={colors.violet}
          />
        ) : null}
      </View>

      <GradientButton
        title={t('periodic.share')}
        icon="send"
        gradient="primary"
        onPress={share}
        testID={`periodic-share-${report.studentId || report.key}`}
        accessibilityLabel={`${t('periodic.share')} — ${report.studentName}`}
      />
      <Text style={[textStyles.small, { textAlign: 'center' }]}>{t('periodic.shareHint')}</Text>
    </Card>
  );
}
