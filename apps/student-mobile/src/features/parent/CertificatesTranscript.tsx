import { useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  ProgressBar,
  QueryState,
  SectionHeader,
  textStyles,
} from '../../components/design/ui';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { colors, radius, type GradientName } from '../../components/design/theme';
import { getParentChildren, getParentDashboard } from '../home/api';
import { resolveStudentOptions } from '../schedule/leave-makeup';
import { getParentCertificates, getParentTranscript } from './api';
import {
  buildCertificateShareText,
  mergeCertificates,
  parseCertificates,
  parseTranscript,
  transcriptHasContent,
  type Certificate,
  type Transcript,
  type TranscriptClass,
} from './certificates';
import { formatScore } from './periodic-report';

export const CERTIFICATES_QUERY_KEY = ['ec', 'parent-certificates'] as const;
export const TRANSCRIPT_QUERY_KEY = ['ec', 'parent-transcript'] as const;

/**
 * Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ (B10) trong Góc phụ huynh.
 * Phụ huynh chọn con như pattern B9 (parent/children, chọn khi có nhiều
 * con); chưa xác định được studentId thì để backend tự scope theo tài khoản.
 * Chứng chỉ lấy từ parent/certificates, dự phòng bản trong transcript khi
 * một trong hai endpoint lỗi/rỗng.
 */
export function CertificatesTranscriptSection() {
  const { t } = useTranslation();
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const dashboard = useQuery({
    queryKey: ['ec', 'parent-dashboard'],
    queryFn: getParentDashboard,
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
  const optionsSettled = !dashboard.isLoading && !children.isLoading;

  const certificatesQuery = useQuery({
    queryKey: [...CERTIFICATES_QUERY_KEY, studentId],
    queryFn: () => getParentCertificates(studentId || undefined),
    enabled: optionsSettled,
    retry: false,
  });
  const transcriptQuery = useQuery({
    queryKey: [...TRANSCRIPT_QUERY_KEY, studentId],
    queryFn: () => getParentTranscript(studentId || undefined),
    enabled: optionsSettled,
    retry: false,
  });

  const transcript = transcriptQuery.isSuccess ? parseTranscript(transcriptQuery.data) : null;
  const certificates = mergeCertificates(
    certificatesQuery.isSuccess ? parseCertificates(certificatesQuery.data) : [],
    transcript?.certificates ?? [],
  );
  const issuedCount = certificates.filter((c) => c.status !== 'Revoked').length;
  const hasContent = certificates.length > 0 || transcriptHasContent(transcript);
  const partialError =
    (certificatesQuery.isError || transcriptQuery.isError) && hasContent
      ? (certificatesQuery.error ?? transcriptQuery.error)
      : null;

  const retryAll = () => {
    void certificatesQuery.refetch();
    void transcriptQuery.refetch();
  };

  return (
    <View testID="certificates-transcript-section" style={{ gap: 12 }}>
      <SectionHeader title={t('certificates.title')} icon="medal" />
      <Text style={textStyles.muted}>{t('certificates.subtitle')}</Text>

      {studentOptions.length > 1 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>
            {t('certificates.student')}
          </Text>
          {studentOptions.map((option) => (
            <StudentRow
              key={option.id}
              title={option.name || t('certificates.student')}
              selected={studentId === option.id}
              testID={`certificates-student-${option.id}`}
              onPress={() => setSelectedStudentId(option.id)}
            />
          ))}
        </View>
      ) : null}

      <QueryState
        isLoading={!optionsSettled || (certificatesQuery.isLoading && transcriptQuery.isLoading)}
        isError={certificatesQuery.isError && transcriptQuery.isError}
        error={certificatesQuery.error ?? transcriptQuery.error}
        isEmpty={!hasContent && !certificatesQuery.isLoading && !transcriptQuery.isLoading}
        emptyMessage={t('certificates.empty')}
        emptyMood="think"
        onRetry={retryAll}
      >
        <View style={{ gap: 12 }}>
          <FadeIn>
            <Card gradient="hero" style={{ padding: 17 }}>
              <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
                <Mascot size={76} mood="cheer" variant="amber" accessory="crown" float />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                    {transcript?.studentName ||
                      certificates[0]?.studentName ||
                      studentOptions.find((o) => o.id === studentId)?.name ||
                      t('certificates.title')}
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 19 }}>
                    {[
                      transcript?.studentCode || certificates[0]?.studentCode,
                      transcript?.cefrLevel
                        ? `CEFR ${transcript.cefrLevel}`
                        : certificates[0]?.cefrLevel
                          ? `CEFR ${certificates[0].cefrLevel}`
                          : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || t('certificates.subtitle')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                    <Chip
                      label={`${t('certificates.certificatesTitle')}: ${issuedCount}`}
                      icon="medal"
                      color={colors.amber}
                      filled
                    />
                    {transcript?.classes.length ? (
                      <Chip
                        label={`${t('certificates.classesTitle')}: ${transcript.classes.length}`}
                        icon="book"
                        color={colors.teal}
                        filled
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            </Card>
          </FadeIn>

          {partialError ? (
            <Card accent="rgba(255,90,118,0.55)" style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="alert" size={20} color={colors.coral} />
                <Text style={[textStyles.body, { flex: 1, fontWeight: '700' }]}>
                  {partialError instanceof Error ? partialError.message : t('common.failed')}
                </Text>
              </View>
              <GhostButton title={t('common.retry')} icon="refresh" onPress={retryAll} />
            </Card>
          ) : null}

          <SectionHeader title={t('certificates.certificatesTitle')} icon="graduation" />
          {certificates.length ? (
            certificates.map((cert, i) => (
              <FadeIn key={cert.id || cert.certificateNo || i} delay={i * 60}>
                <CertificateCard cert={cert} />
              </FadeIn>
            ))
          ) : (
            <Text style={textStyles.muted}>{t('certificates.empty')}</Text>
          )}

          <SectionHeader title={t('certificates.transcriptTitle')} icon="chart" />
          {transcriptHasContent(transcript) && transcript ? (
            <TranscriptCard transcript={transcript} />
          ) : (
            <Text style={textStyles.muted}>{t('certificates.emptyTranscript')}</Text>
          )}
        </View>
      </QueryState>
    </View>
  );
}

function StudentRow({
  title,
  selected,
  onPress,
  testID,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? 'rgba(47,168,255,0.16)' : 'rgba(6,10,24,0.55)',
        paddingHorizontal: 14,
        paddingVertical: 10,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Avatar name={title} size={36} gradient="amber" />
      <Text style={{ flex: 1, color: colors.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
      {selected ? <Icon name="check" size={18} color={colors.primary} /> : null}
    </Pressable>
  );
}

function dateOnly(value: string, language: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function useGradeLabel(): (grade: string) => string {
  const { t } = useTranslation();
  return (grade: string) => {
    switch (grade) {
      case 'Excellent':
        return t('certificates.gradeExcellent');
      case 'Good':
        return t('certificates.gradeGood');
      case 'Fair':
        return t('certificates.gradeFair');
      case 'Pass':
        return t('certificates.gradePass');
      default:
        return grade;
    }
  };
}

function PercentMini({
  label,
  percent,
  gradient,
}: {
  label: string;
  percent: number | null;
  gradient: GradientName;
}) {
  if (percent === null) return null;
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        <Text style={textStyles.small}>{label}</Text>
        <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>{percent}%</Text>
      </View>
      <ProgressBar percent={percent} height={7} gradient={gradient} />
    </View>
  );
}

function PercentGrid({
  attendancePercent,
  homeworkPercent,
  examPercent,
  masteryPercent,
}: {
  attendancePercent: number | null;
  homeworkPercent: number | null;
  examPercent: number | null;
  masteryPercent: number | null;
}) {
  const { t } = useTranslation();
  if (
    attendancePercent === null &&
    homeworkPercent === null &&
    examPercent === null &&
    masteryPercent === null
  ) {
    return null;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <PercentMini
        label={t('certificates.attendance')}
        percent={attendancePercent}
        gradient="green"
      />
      <PercentMini label={t('certificates.homework')} percent={homeworkPercent} gradient="amber" />
      <PercentMini label={t('certificates.exam')} percent={examPercent} gradient="primary" />
      <PercentMini label={t('certificates.mastery')} percent={masteryPercent} gradient="violet" />
    </View>
  );
}

function DetailRow({
  label,
  value,
  selectable,
}: {
  label: string;
  value: string;
  selectable?: boolean;
}) {
  if (!value) return null;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={textStyles.muted}>{label}</Text>
      <Text
        selectable={selectable}
        style={{ color: colors.text, fontWeight: '800', flex: 1, textAlign: 'right' }}
      >
        {value}
      </Text>
    </View>
  );
}

function CertificateCard({ cert }: { cert: Certificate }) {
  const { t, i18n } = useTranslation();
  const gradeLabel = useGradeLabel();
  const revoked = cert.status === 'Revoked';
  const issuedAtLabel = dateOnly(cert.issuedAt, i18n.language);

  const share = () => {
    const message = buildCertificateShareText(cert, {
      title: t('certificates.shareTitle'),
      student: t('certificates.studentLabel'),
      course: t('certificates.course'),
      className: t('certificates.className'),
      grade: t('certificates.grade'),
      gradeLabel: gradeLabel(cert.grade),
      finalScore: t('certificates.finalScore'),
      issuedAt: t('certificates.issuedAt'),
      issuedAtLabel,
      certificateNo: t('certificates.certificateNo'),
      verificationCode: t('certificates.verificationCode'),
      revoked: t('certificates.statusRevoked'),
      revokeReason: t('certificates.revokeReason'),
    });
    void Share.share({ title: t('certificates.shareTitle'), message }).catch(() => undefined);
  };

  // Pattern "sao chép" hiện có của app (tuition/family): Share sheet với
  // đúng nội dung cần sao chép, chưa có thư viện clipboard trong deps.
  const copyCode = () => {
    void Share.share({ message: cert.verificationCode }).catch(() => undefined);
  };

  return (
    <Card
      testID={`certificate-${cert.id || cert.certificateNo}`}
      accent={revoked ? 'rgba(255,90,118,0.65)' : 'rgba(255,176,32,0.55)'}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconBadge icon="medal" gradient={revoked ? 'coral' : 'amber'} size={50} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={textStyles.h3}>
            {cert.courseName || cert.className || t('certificates.shareTitle')}
          </Text>
          {cert.className && cert.courseName ? (
            <Text style={textStyles.small}>
              {t('certificates.className')}: {cert.className}
            </Text>
          ) : null}
          {cert.studentName ? (
            <Text style={textStyles.small}>
              {cert.studentName}
              {cert.studentCode ? ` · ${cert.studentCode}` : ''}
            </Text>
          ) : null}
        </View>
        {cert.cefrLevel ? <Chip label={cert.cefrLevel} color={colors.primary} filled /> : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {revoked ? (
          <Chip label={t('certificates.statusRevoked')} icon="alert" color={colors.coral} filled />
        ) : (
          <Chip label={t('certificates.statusIssued')} icon="shield" color={colors.green} filled />
        )}
        {cert.grade ? (
          <Chip
            label={`${t('certificates.grade')}: ${gradeLabel(cert.grade)}`}
            icon="trophy"
            color={revoked ? colors.muted : colors.amber}
          />
        ) : null}
        {cert.finalScore !== null ? (
          <Chip
            label={`${t('certificates.finalScore')}: ${formatScore(cert.finalScore)}`}
            icon="star"
            color={colors.violet}
          />
        ) : null}
      </View>

      {revoked ? (
        <View
          style={{
            flexDirection: 'row',
            gap: 9,
            alignItems: 'center',
            backgroundColor: 'rgba(255,90,118,0.14)',
            borderColor: 'rgba(255,90,118,0.45)',
            borderWidth: 1,
            borderRadius: 14,
            padding: 12,
          }}
        >
          <Icon name="alert" size={20} color={colors.coral} />
          <Text style={{ flex: 1, color: colors.text, fontWeight: '800', lineHeight: 19 }}>
            {t('certificates.statusRevoked')}
            {cert.revokeReason ? ` — ${t('certificates.revokeReason')}: ${cert.revokeReason}` : ''}
          </Text>
        </View>
      ) : null}

      <PercentGrid
        attendancePercent={cert.attendancePercent}
        homeworkPercent={cert.homeworkPercent}
        examPercent={cert.examPercent}
        masteryPercent={cert.masteryPercent}
      />

      <View style={{ gap: 6 }}>
        <DetailRow label={t('certificates.issuedAt')} value={issuedAtLabel} />
        <DetailRow label={t('certificates.certificateNo')} value={cert.certificateNo} selectable />
        <DetailRow
          label={t('certificates.verificationCode')}
          value={cert.verificationCode}
          selectable
        />
        <DetailRow label={t('certificates.note')} value={cert.note} />
      </View>

      <GradientButton
        title={t('certificates.share')}
        icon="send"
        gradient={revoked ? 'coral' : 'amber'}
        onPress={share}
        testID={`certificate-share-${cert.id || cert.certificateNo}`}
        accessibilityLabel={`${t('certificates.share')} — ${cert.courseName || cert.certificateNo}`}
      />
      {cert.verificationCode ? (
        <GhostButton
          title={t('certificates.copyCode')}
          icon="link"
          onPress={copyCode}
          testID={`certificate-copy-${cert.id || cert.certificateNo}`}
        />
      ) : null}
      <Text style={[textStyles.small, { textAlign: 'center' }]}>{t('certificates.shareHint')}</Text>
    </Card>
  );
}

function TranscriptClassRow({ item }: { item: TranscriptClass }) {
  const { t, i18n } = useTranslation();
  const gradeLabel = useGradeLabel();
  return (
    <View
      style={{
        backgroundColor: colors.surface2,
        borderColor: colors.borderSoft,
        borderWidth: 1,
        borderRadius: 16,
        padding: 13,
        gap: 9,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBadge icon="book" gradient="primary" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
            {item.className || item.courseName}
          </Text>
          {item.courseName && item.className ? (
            <Text style={textStyles.small}>{item.courseName}</Text>
          ) : null}
          {item.enrolledAt ? (
            <Text style={textStyles.small}>
              {t('certificates.enrolledAt')}: {dateOnly(item.enrolledAt, i18n.language)}
            </Text>
          ) : null}
        </View>
        {item.courseCefrLevel ? (
          <Chip label={item.courseCefrLevel} color={colors.primary} filled />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {item.status ? <Chip label={item.status} icon="flag" color={colors.teal} /> : null}
        {item.grade ? (
          <Chip
            label={`${t('certificates.grade')}: ${gradeLabel(item.grade)}`}
            icon="trophy"
            color={colors.amber}
          />
        ) : null}
        {item.finalScore !== null ? (
          <Chip
            label={`${t('certificates.finalScore')}: ${formatScore(item.finalScore)}`}
            icon="star"
            color={colors.violet}
          />
        ) : null}
      </View>
      <PercentGrid
        attendancePercent={item.attendancePercent}
        homeworkPercent={item.homeworkPercent}
        examPercent={item.examPercent}
        masteryPercent={item.masteryPercent}
      />
    </View>
  );
}

function TranscriptCard({ transcript }: { transcript: Transcript }) {
  const { t, i18n } = useTranslation();
  return (
    <Card testID="transcript-card">
      {transcript.studentName ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <Avatar name={transcript.studentName} size={46} gradient="violet" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={textStyles.h3}>{transcript.studentName}</Text>
            {transcript.studentCode ? (
              <Text style={textStyles.small}>{transcript.studentCode}</Text>
            ) : null}
          </View>
          {transcript.cefrLevel ? (
            <Chip label={`CEFR ${transcript.cefrLevel}`} color={colors.primary} filled />
          ) : null}
        </View>
      ) : null}

      {transcript.classes.length ? (
        <View style={{ gap: 9 }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
            {t('certificates.classesTitle')}
          </Text>
          {transcript.classes.map((item, i) => (
            <TranscriptClassRow key={item.classId || `${item.className}-${i}`} item={item} />
          ))}
        </View>
      ) : null}

      {transcript.exams.length ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
            {t('certificates.examsTitle')}
          </Text>
          {transcript.exams.slice(0, 5).map((exam, i) => (
            <View
              key={exam.examId || `${exam.title}-${i}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                backgroundColor: colors.surface2,
                borderColor: colors.borderSoft,
                borderWidth: 1,
                borderRadius: 14,
                padding: 11,
              }}
            >
              <IconBadge icon="target" gradient="violet" size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>{exam.title}</Text>
                <Text style={textStyles.small}>
                  {[
                    exam.type,
                    exam.submittedAt
                      ? `${t('certificates.submittedAt')}: ${dateOnly(exam.submittedAt, i18n.language)}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {exam.score !== null ? (
                  <Text style={{ color: colors.text, fontWeight: '900' }}>
                    {formatScore(exam.score)}
                    {exam.maxScore !== null ? `/${formatScore(exam.maxScore)}` : ''}
                    {exam.percent !== null ? ` · ${exam.percent}%` : ''}
                  </Text>
                ) : exam.percent !== null ? (
                  <Text style={{ color: colors.text, fontWeight: '900' }}>{exam.percent}%</Text>
                ) : null}
                {exam.cefrResult ? <Chip label={exam.cefrResult} color={colors.teal} /> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {transcript.masteryBySkill.length ? (
        <View style={{ gap: 9 }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
            {t('certificates.masteryTitle')}
          </Text>
          {transcript.masteryBySkill.slice(0, 8).map((item, i) => (
            <View key={`${item.skill}-${item.topic}-${i}`} style={{ gap: 5 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[textStyles.muted, { flex: 1 }]}>
                  {[item.skill, item.topic].filter(Boolean).join(' · ')}
                  {item.cefrLevel ? ` · ${item.cefrLevel}` : ''}
                </Text>
                {item.scorePercent !== null ? (
                  <Text style={{ color: colors.text, fontWeight: '900' }}>
                    {item.scorePercent}%
                  </Text>
                ) : null}
              </View>
              {item.scorePercent !== null ? (
                <ProgressBar percent={item.scorePercent} height={8} gradient="violet" />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
