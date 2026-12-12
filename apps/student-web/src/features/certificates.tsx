'use client';

import { useId, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  Award,
  BadgeCheck,
  Ban,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  GraduationCap,
  Printer,
  Share2,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Target,
  Trophy,
  Users,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Label, Progress, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { copyText, formatPercent, normalizePercent } from '@/features/periodic-reports';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, bool, idOf, list, num, str, titleOf } from '@/lib/api/types';
import { cn, formatDate } from '@/lib/utils';

/**
 * Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ (B10).
 * Contract: GET parent/certificates?studentId=, GET parent/transcript?studentId=,
 * GET certificates/verify/{code} (công khai). studentId bỏ trống = chính học
 * viên; phụ huynh chọn con như trang phụ huynh/lịch học (parent/children).
 * Parse phòng thủ: field thiếu/null không vỡ thẻ, mục không có dữ liệu thì ẩn.
 */

// ---------- Kiểu + helper thuần (có test) ----------

export interface Certificate {
  id?: string;
  studentId?: string;
  studentName?: string;
  studentCode?: string;
  classId?: string;
  className?: string;
  courseId?: string;
  courseName?: string;
  certificateNo?: string;
  verificationCode?: string;
  status?: string;
  issuedAt?: string;
  finalScore?: number;
  grade?: string;
  cefrLevel?: string;
  attendancePercent?: number;
  homeworkPercent?: number;
  examPercent?: number;
  masteryPercent?: number;
  revokeReason?: string;
  note?: string;
}

export interface TranscriptClass {
  classId?: string;
  className?: string;
  courseId?: string;
  courseName?: string;
  courseCefrLevel?: string;
  status?: string;
  enrolledAt?: string;
  attendancePercent?: number;
  homeworkPercent?: number;
  examPercent?: number;
  masteryPercent?: number;
  finalScore?: number;
  grade?: string;
}

export interface TranscriptExam {
  examId?: string;
  title?: string;
  type?: string;
  score?: number;
  maxScore?: number;
  percent?: number;
  cefrResult?: string;
  submittedAt?: string;
}

export interface TranscriptMastery {
  skill?: string;
  topic?: string;
  cefrLevel?: string;
  score?: number;
}

export interface Transcript {
  studentId?: string;
  studentName?: string;
  studentCode?: string;
  cefrLevel?: string;
  classes: TranscriptClass[];
  exams: TranscriptExam[];
  masteryBySkill: TranscriptMastery[];
  certificates: Certificate[];
}

export interface CertificateVerification {
  valid: boolean;
  status?: string;
  studentName?: string;
  courseName?: string;
  className?: string;
  cefrLevel?: string;
  grade?: string;
  finalScore?: number;
  issuedAt?: string;
  certificateNo?: string;
}

const GRADE_LABELS: Record<string, { vi: string; en: string }> = {
  excellent: { vi: 'Xuất sắc', en: 'Excellent' },
  good: { vi: 'Giỏi', en: 'Good' },
  fair: { vi: 'Khá', en: 'Fair' },
  pass: { vi: 'Đạt', en: 'Pass' },
};

/** Xếp loại contract (Excellent|Good|Fair|Pass) → nhãn vi/en; lạ → giữ nguyên, thiếu → '—'. */
export function formatGrade(grade: string | null | undefined, locale: string): string {
  if (!grade?.trim()) return '—';
  const label = GRADE_LABELS[grade.trim().toLowerCase()];
  if (!label) return grade.trim();
  return locale === 'en' ? label.en : label.vi;
}

/** Điểm cuối khóa: tối đa 1 chữ số thập phân theo locale; thiếu → '—'. */
export function formatScore(score: number | null | undefined, locale: string): string {
  if (score == null || Number.isNaN(score)) return '—';
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    maximumFractionDigits: 1,
  }).format(score);
}

export function isRevoked(certificate: Pick<Certificate, 'status'>): boolean {
  return (certificate.status ?? '').trim().toLowerCase() === 'revoked';
}

/**
 * Nội dung chia sẻ tiếng Việt (Zalo/Facebook) kèm mã xác thực để người nhận
 * tự kiểm chứng; có verifyUrl thì kèm link trang xác thực công khai.
 */
export function buildCertificateShareText(
  certificate: Certificate,
  verifyUrl?: string,
): string {
  const lines: string[] = [];
  const name = certificate.studentName?.trim();
  lines.push(
    `🎓 Chứng chỉ hoàn thành khóa học${name ? ` của ${name}` : ''} — English Center`,
  );
  if (certificate.courseName) lines.push(`• Khóa học: ${certificate.courseName}`);
  if (certificate.className) lines.push(`• Lớp: ${certificate.className}`);
  if (certificate.cefrLevel) lines.push(`• Trình độ CEFR: ${certificate.cefrLevel}`);
  if (certificate.grade) {
    lines.push(`• Xếp loại: ${formatGrade(certificate.grade, 'vi')}`);
  }
  if (certificate.finalScore != null) {
    lines.push(`• Điểm cuối khóa: ${formatScore(certificate.finalScore, 'vi')}`);
  }
  if (certificate.issuedAt) {
    lines.push(`• Ngày cấp: ${formatDate(certificate.issuedAt, 'vi')}`);
  }
  if (certificate.certificateNo) {
    lines.push(`• Số hiệu chứng chỉ: ${certificate.certificateNo}`);
  }
  if (certificate.verificationCode) {
    lines.push(`• Mã xác thực: ${certificate.verificationCode}`);
  }
  if (verifyUrl) lines.push(`Kiểm chứng tại: ${verifyUrl}`);
  return lines.join('\n');
}

/** Trạng thái lớp → khóa i18n; giá trị lạ → null (UI hiện nguyên văn backend). */
export function classStatusKey(status: string | null | undefined): string | null {
  switch ((status ?? '').trim().toLowerCase()) {
    case 'active':
    case 'studying':
    case 'enrolled':
      return 'classStatusActive';
    case 'completed':
    case 'finished':
    case 'graduated':
      return 'classStatusCompleted';
    case 'dropped':
    case 'withdrawn':
    case 'left':
      return 'classStatusDropped';
    case 'paused':
    case 'onhold':
    case 'on-hold':
      return 'classStatusPaused';
    case 'reserved':
      return 'classStatusReserved';
    case 'transferred':
      return 'classStatusTransferred';
    default:
      return null;
  }
}

/** Loại bài thi → khóa i18n; giá trị lạ → null (UI hiện nguyên văn backend). */
export function examTypeKey(type: string | null | undefined): string | null {
  switch ((type ?? '').trim().toLowerCase()) {
    case 'final':
      return 'examTypeFinal';
    case 'midterm':
    case 'mid-term':
      return 'examTypeMidterm';
    case 'placement':
      return 'examTypePlacement';
    case 'quiz':
      return 'examTypeQuiz';
    case 'mock':
    case 'mocktest':
    case 'mock-test':
      return 'examTypeMock';
    default:
      return null;
  }
}

export function parseCertificate(raw: unknown): Certificate {
  const record = asRecord(raw);
  return {
    id: str(record, 'id'),
    studentId: str(record, 'studentId'),
    studentName: str(record, 'studentName', 'fullName', 'name'),
    studentCode: str(record, 'studentCode', 'code'),
    classId: str(record, 'classId'),
    className: str(record, 'className'),
    courseId: str(record, 'courseId'),
    courseName: str(record, 'courseName'),
    certificateNo: str(record, 'certificateNo', 'certificateNumber'),
    verificationCode: str(record, 'verificationCode', 'verifyCode'),
    status: str(record, 'status'),
    issuedAt: str(record, 'issuedAt', 'issueDate', 'creationTime'),
    finalScore: num(record, 'finalScore', 'score'),
    grade: str(record, 'grade'),
    cefrLevel: str(record, 'cefrLevel', 'cefr'),
    attendancePercent: normalizePercent(num(record, 'attendancePercent')),
    homeworkPercent: normalizePercent(num(record, 'homeworkPercent')),
    examPercent: normalizePercent(num(record, 'examPercent')),
    masteryPercent: normalizePercent(num(record, 'masteryPercent')),
    revokeReason: str(record, 'revokeReason', 'revokedReason'),
    note: str(record, 'note'),
  };
}

export function parseCertificates(data: unknown): Certificate[] {
  return asList(data).map(parseCertificate);
}

export function parseTranscript(data: unknown): Transcript {
  const record = asRecord(data);
  return {
    studentId: str(record, 'studentId', 'id'),
    studentName: str(record, 'studentName', 'fullName', 'name'),
    studentCode: str(record, 'studentCode', 'code'),
    cefrLevel: str(record, 'cefrLevel', 'cefr'),
    classes: list(record, 'classes').map((item) => ({
      classId: str(item, 'classId', 'id'),
      className: str(item, 'className', 'name'),
      courseId: str(item, 'courseId'),
      courseName: str(item, 'courseName'),
      courseCefrLevel: str(item, 'courseCefrLevel', 'cefrLevel'),
      status: str(item, 'status'),
      enrolledAt: str(item, 'enrolledAt', 'enrollmentDate'),
      attendancePercent: normalizePercent(num(item, 'attendancePercent')),
      homeworkPercent: normalizePercent(num(item, 'homeworkPercent')),
      examPercent: normalizePercent(num(item, 'examPercent')),
      masteryPercent: normalizePercent(num(item, 'masteryPercent')),
      finalScore: num(item, 'finalScore', 'score'),
      grade: str(item, 'grade'),
    })),
    exams: list(record, 'exams').map((item) => ({
      examId: str(item, 'examId', 'id'),
      title: str(item, 'title', 'name', 'examTitle'),
      type: str(item, 'type', 'examType'),
      score: num(item, 'score'),
      maxScore: num(item, 'maxScore'),
      percent: normalizePercent(num(item, 'percent', 'percentage')),
      cefrResult: str(item, 'cefrResult', 'cefrLevel'),
      submittedAt: str(item, 'submittedAt', 'submittedDate', 'creationTime'),
    })),
    masteryBySkill: list(record, 'masteryBySkill', 'mastery').map((item) => ({
      skill: str(item, 'skill', 'skillName', 'name'),
      topic: str(item, 'topic', 'topicName'),
      cefrLevel: str(item, 'cefrLevel', 'cefr'),
      score: normalizePercent(num(item, 'score', 'masteryPercent', 'percent')),
    })),
    certificates: list(record, 'certificates').map(parseCertificate),
  };
}

export function parseCertificateVerification(data: unknown): CertificateVerification {
  const record = asRecord(data);
  const status = str(record, 'status');
  return {
    // valid=false hoặc status=Revoked đều coi như không còn hiệu lực.
    valid: (bool(record, 'valid', 'isValid') ?? false) && !isRevoked({ status }),
    status,
    studentName: str(record, 'studentName', 'fullName', 'name'),
    courseName: str(record, 'courseName'),
    className: str(record, 'className'),
    cefrLevel: str(record, 'cefrLevel', 'cefr'),
    grade: str(record, 'grade'),
    finalScore: num(record, 'finalScore', 'score'),
    issuedAt: str(record, 'issuedAt', 'issueDate'),
    certificateNo: str(record, 'certificateNo', 'certificateNumber'),
  };
}

// ---------- Thẻ chứng chỉ ----------

function CertMetric({
  icon: Icon,
  label,
  percent,
  locale,
}: {
  icon: LucideIcon;
  label: string;
  percent?: number;
  locale: string;
}) {
  if (percent == null) return null;
  return (
    <div className="certificate-metric grid gap-1.5 rounded-2xl border border-night-700/70 bg-night-950/40 px-3.5 py-3">
      <p className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider text-ink-400">
        <span className="flex items-center gap-1.5">
          <Icon className="size-4 text-star-300" aria-hidden /> {label}
        </span>
        <span className="text-sm normal-case tracking-normal text-ink-100">
          {formatPercent(percent, locale)}
        </span>
      </p>
      <Progress value={percent} label={label} className="certificate-progress" />
    </div>
  );
}

export function CertificateCard({ certificate }: { certificate: Certificate }) {
  const t = useTranslations('certificates');
  const locale = useLocale();
  const cardRef = useRef<HTMLDivElement>(null);
  const fallbackId = useId();
  const [feedback, setFeedback] = useState<
    'idle' | 'copiedCode' | 'copiedShare' | 'failed'
  >('idle');

  const revoked = isRevoked(certificate);
  const verifyUrl =
    typeof window !== 'undefined' && certificate.verificationCode
      ? `${window.location.origin}${locale === 'en' ? '/en' : ''}/verify-certificate/${encodeURIComponent(certificate.verificationCode)}`
      : undefined;
  const shareText = buildCertificateShareText(certificate, verifyUrl);

  const onCopyCode = async () => {
    if (!certificate.verificationCode) return;
    setFeedback((await copyText(certificate.verificationCode)) ? 'copiedCode' : 'failed');
  };

  const onShare = async () => {
    // navigator.share (mobile) trước; không có/hủy lỗi khác → copy shareText.
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: t('shareTitle'),
          text: shareText,
          ...(verifyUrl ? { url: verifyUrl } : {}),
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    setFeedback((await copyText(shareText)) ? 'copiedShare' : 'failed');
  };

  const onPrint = () => {
    const card = cardRef.current;
    if (!card) return;
    // Print CSS (globals.css): chỉ in chứng chỉ này, A4 ngang, nền trắng.
    document.documentElement.classList.add('certificate-print-mode');
    card.classList.add('certificate-print-target');
    const cleanup = () => {
      document.documentElement.classList.remove('certificate-print-mode');
      card.classList.remove('certificate-print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  return (
    <div ref={cardRef} className="certificate-card">
      <div
        className={cn(
          'relative overflow-hidden rounded-[var(--radius-card)] border-2 p-[3px]',
          revoked
            ? 'border-heart-500/60 bg-gradient-to-br from-heart-500/30 via-night-900 to-night-950'
            : 'border-star-400/50 bg-gradient-to-br from-star-400/50 via-brand-500/25 to-mint-500/40',
        )}
      >
        <div className="relative overflow-hidden rounded-[calc(var(--radius-card)-3px)] border border-star-400/25 bg-gradient-to-br from-night-850 via-night-900 to-night-950 px-5 py-6 sm:px-8">
          <Mascot
            variant={revoked ? 'rose' : 'gold'}
            mood={revoked ? 'sad' : 'cheer'}
            className="certificate-no-print pointer-events-none absolute -bottom-4 -right-3 hidden size-32 opacity-90 sm:block"
          />
          {revoked ? (
            <p
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 whitespace-nowrap text-5xl font-black uppercase tracking-widest text-heart-500/20 sm:text-7xl"
            >
              {t('revokedWatermark')}
            </p>
          ) : null}

          <div className="relative grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'certificate-seal grid size-14 shrink-0 place-items-center rounded-full border-4 border-dashed text-night-950',
                    revoked
                      ? 'border-heart-400/70 bg-gradient-to-br from-heart-400 to-rose-600 text-white'
                      : 'border-star-300 bg-gradient-to-br from-star-300 via-amber-400 to-amber-600 shadow-[0_10px_28px_rgb(245_158_11/0.45)]',
                  )}
                >
                  {revoked ? (
                    <Ban className="size-7" aria-hidden />
                  ) : (
                    <Award className="size-7" aria-hidden />
                  )}
                </span>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.22em] text-star-300">
                    English Center
                  </p>
                  <p className="text-xl font-black leading-tight sm:text-2xl">
                    {t('certificateOfCompletion')}
                  </p>
                </div>
              </div>
              {revoked ? (
                <Badge variant="heart" className="px-3 py-1.5 text-sm">
                  <ShieldX className="size-4" aria-hidden /> {t('revokedBadge')}
                </Badge>
              ) : (
                <Badge variant="mint" className="px-3 py-1.5 text-sm">
                  <BadgeCheck className="size-4" aria-hidden /> {t('issuedBadge')}
                </Badge>
              )}
            </div>

            <div className="grid gap-1 text-center sm:pr-24 sm:text-left">
              <p className="font-semibold text-ink-300">{t('proudlyPresented')}</p>
              <p className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                {certificate.studentName ?? t('studentFallback')}
              </p>
              {certificate.studentCode ? (
                <p className="font-bold text-ink-400">
                  {t('studentCode')}: {certificate.studentCode}
                </p>
              ) : null}
              {certificate.courseName ? (
                <p className="mt-1 flex flex-wrap items-center justify-center gap-2 text-lg font-extrabold text-brand-300 sm:justify-start">
                  <GraduationCap className="size-5" aria-hidden />
                  {certificate.courseName}
                  {certificate.className ? (
                    <span className="font-bold text-ink-300">
                      · {t('class')} {certificate.className}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {certificate.cefrLevel ? (
                <Badge variant="gem" className="px-3 py-1.5 text-sm">
                  <Sparkles className="size-4" aria-hidden /> CEFR {certificate.cefrLevel}
                </Badge>
              ) : null}
              {certificate.grade ? (
                <Badge variant="star" className="px-3 py-1.5 text-sm">
                  <Trophy className="size-4" aria-hidden /> {t('grade')}:{' '}
                  {formatGrade(certificate.grade, locale)}
                </Badge>
              ) : null}
              {certificate.finalScore != null ? (
                <Badge variant="brand" className="px-3 py-1.5 text-sm">
                  {t('finalScore')}: {formatScore(certificate.finalScore, locale)}
                </Badge>
              ) : null}
              {certificate.issuedAt ? (
                <Badge variant="outline" className="px-3 py-1.5 text-sm">
                  {t('issuedAt')}: {formatDate(certificate.issuedAt, locale)}
                </Badge>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <CertMetric
                icon={CalendarCheck2}
                label={t('attendance')}
                percent={certificate.attendancePercent}
                locale={locale}
              />
              <CertMetric
                icon={ClipboardCheck}
                label={t('homework')}
                percent={certificate.homeworkPercent}
                locale={locale}
              />
              <CertMetric
                icon={FileText}
                label={t('exam')}
                percent={certificate.examPercent}
                locale={locale}
              />
              <CertMetric
                icon={Target}
                label={t('mastery')}
                percent={certificate.masteryPercent}
                locale={locale}
              />
            </div>

            {revoked ? (
              <div
                role="alert"
                className="grid gap-1 rounded-2xl border border-heart-500/50 bg-heart-500/10 px-4 py-3"
              >
                <p className="flex items-center gap-2 font-black text-heart-400">
                  <ShieldX className="size-5" aria-hidden /> {t('revokedBadge')}
                </p>
                <p className="font-medium leading-relaxed text-ink-200">
                  {t('revokedNotice')}
                </p>
                {certificate.revokeReason ? (
                  <p className="font-semibold text-ink-300">
                    {t('revokeReason')}: {certificate.revokeReason}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-t border-dashed border-night-600/80 pt-4">
              {certificate.certificateNo ? (
                <p className="grid">
                  <span className="text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
                    {t('certificateNo')}
                  </span>
                  <span className="font-mono text-base font-black tracking-wide">
                    {certificate.certificateNo}
                  </span>
                </p>
              ) : null}
              {certificate.verificationCode ? (
                <p className="grid">
                  <span className="flex items-center gap-1.5 text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
                    <ShieldCheck className="size-3.5 text-mint-300" aria-hidden />
                    {t('verificationCode')}
                  </span>
                  <span className="font-mono text-base font-black tracking-widest text-mint-300">
                    {certificate.verificationCode}
                  </span>
                </p>
              ) : null}
              {certificate.note ? (
                <p className="max-w-sm font-medium text-ink-300">
                  {t('note')}: {certificate.note}
                </p>
              ) : null}
            </div>

            <div className="certificate-no-print grid gap-3">
              <div className="flex flex-wrap gap-3">
                <Button size="lg" variant="star" onClick={onPrint}>
                  <Printer aria-hidden /> {t('printCertificate')}
                </Button>
                {!revoked && certificate.verificationCode ? (
                  <>
                    <Button size="lg" variant="mint" onClick={() => void onShare()}>
                      <Share2 aria-hidden /> {t('share')}
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      onClick={() => void onCopyCode()}
                    >
                      <Copy aria-hidden /> {t('copyCode')}
                    </Button>
                  </>
                ) : null}
                {feedback === 'copiedCode' || feedback === 'copiedShare' ? (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 self-center font-bold text-mint-300"
                  >
                    <CheckCircle2 className="size-5" aria-hidden />
                    {feedback === 'copiedCode' ? t('copiedCode') : t('copiedShare')}
                  </p>
                ) : null}
              </div>
              {feedback === 'failed' ? (
                <div className="grid gap-2">
                  <p role="alert" className="font-bold text-coral-300">
                    {t('copyFailed')}
                  </p>
                  <Textarea
                    id={fallbackId}
                    aria-label={t('copyFallbackLabel')}
                    readOnly
                    value={shareText}
                    rows={7}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Bảng điểm ----------

const thClass =
  'whitespace-nowrap px-3.5 py-3 text-left text-[0.7rem] font-black uppercase tracking-wider text-ink-400';
const tdClass = 'whitespace-nowrap px-3.5 py-3 font-semibold text-ink-200';

function TranscriptSection({ transcript }: { transcript: Transcript }) {
  const t = useTranslations('certificates');
  const locale = useLocale();
  const hasAny =
    transcript.classes.length > 0 ||
    transcript.exams.length > 0 ||
    transcript.masteryBySkill.length > 0;

  return (
    <section aria-labelledby="transcript-heading" className="grid gap-8">
      <div>
        <SectionTitle icon={FileText} tone="sky" id="transcript-heading">
          {t('transcriptTitle')}
          {transcript.studentName ? ` — ${transcript.studentName}` : ''}
        </SectionTitle>
        <div className="flex flex-wrap gap-2">
          {transcript.studentCode ? (
            <Badge variant="outline">
              {t('studentCode')}: {transcript.studentCode}
            </Badge>
          ) : null}
          {transcript.cefrLevel ? (
            <Badge variant="gem">CEFR {transcript.cefrLevel}</Badge>
          ) : null}
        </div>
      </div>

      {!hasAny ? <EmptyState message={t('transcriptEmpty')} /> : null}

      {hasAny ? (
        <div className="grid gap-3">
          <SectionTitle icon={GraduationCap} tone="mint">
            {t('classesTitle')}
          </SectionTitle>
          {transcript.classes.length === 0 ? (
            <EmptyState message={t('classesEmpty')} />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse">
                  <thead className="border-b border-night-700 bg-night-950/50">
                    <tr>
                      <th scope="col" className={thClass}>{t('class')}</th>
                      <th scope="col" className={thClass}>{t('course')}</th>
                      <th scope="col" className={thClass}>{t('status')}</th>
                      <th scope="col" className={thClass}>{t('enrolledAt')}</th>
                      <th scope="col" className={thClass}>{t('attendance')}</th>
                      <th scope="col" className={thClass}>{t('homework')}</th>
                      <th scope="col" className={thClass}>{t('exam')}</th>
                      <th scope="col" className={thClass}>{t('mastery')}</th>
                      <th scope="col" className={thClass}>{t('finalScore')}</th>
                      <th scope="col" className={thClass}>{t('grade')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transcript.classes.map((item, index) => {
                      const statusKey = classStatusKey(item.status);
                      return (
                        <tr
                          key={item.classId || index}
                          className="border-b border-night-800 last:border-0 hover:bg-night-800/40"
                        >
                          <td className={cn(tdClass, 'font-extrabold text-ink-100')}>
                            {item.className ?? '—'}
                          </td>
                          <td className={tdClass}>
                            {item.courseName ?? '—'}
                            {item.courseCefrLevel ? (
                              <Badge variant="gem" className="ml-2">
                                {item.courseCefrLevel}
                              </Badge>
                            ) : null}
                          </td>
                          <td className={tdClass}>
                            {item.status ? (
                              <Badge
                                variant={
                                  statusKey === 'classStatusCompleted'
                                    ? 'mint'
                                    : statusKey === 'classStatusActive'
                                      ? 'brand'
                                      : 'outline'
                                }
                              >
                                {statusKey ? t(statusKey) : item.status}
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={tdClass}>{formatDate(item.enrolledAt, locale)}</td>
                          <td className={tdClass}>
                            {formatPercent(item.attendancePercent, locale)}
                          </td>
                          <td className={tdClass}>
                            {formatPercent(item.homeworkPercent, locale)}
                          </td>
                          <td className={tdClass}>
                            {formatPercent(item.examPercent, locale)}
                          </td>
                          <td className={tdClass}>
                            {formatPercent(item.masteryPercent, locale)}
                          </td>
                          <td className={cn(tdClass, 'font-black text-star-300')}>
                            {formatScore(item.finalScore, locale)}
                          </td>
                          <td className={tdClass}>{formatGrade(item.grade, locale)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {hasAny ? (
        <div className="grid gap-3">
          <SectionTitle icon={ClipboardCheck} tone="gold">
            {t('examsTitle')}
          </SectionTitle>
          {transcript.exams.length === 0 ? (
            <EmptyState message={t('examsEmpty')} />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse">
                  <thead className="border-b border-night-700 bg-night-950/50">
                    <tr>
                      <th scope="col" className={thClass}>{t('exam')}</th>
                      <th scope="col" className={thClass}>{t('examType')}</th>
                      <th scope="col" className={thClass}>{t('examScore')}</th>
                      <th scope="col" className={thClass}>%</th>
                      <th scope="col" className={thClass}>{t('cefrLevel')}</th>
                      <th scope="col" className={thClass}>{t('submittedAt')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transcript.exams.map((exam, index) => {
                      const typeKey = examTypeKey(exam.type);
                      return (
                        <tr
                          key={exam.examId || index}
                          className="border-b border-night-800 last:border-0 hover:bg-night-800/40"
                        >
                          <td className={cn(tdClass, 'font-extrabold text-ink-100')}>
                            {exam.title ?? '—'}
                          </td>
                          <td className={tdClass}>
                            {exam.type ? (typeKey ? t(typeKey) : exam.type) : '—'}
                          </td>
                          <td className={cn(tdClass, 'font-black text-star-300')}>
                            {exam.score != null
                              ? `${formatScore(exam.score, locale)}${exam.maxScore != null ? ` / ${formatScore(exam.maxScore, locale)}` : ''}`
                              : '—'}
                          </td>
                          <td className={tdClass}>{formatPercent(exam.percent, locale)}</td>
                          <td className={tdClass}>
                            {exam.cefrResult ? (
                              <Badge variant="gem">{exam.cefrResult}</Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={tdClass}>
                            {formatDate(exam.submittedAt, locale)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      ) : null}

      {hasAny ? (
        <div className="grid gap-3">
          <SectionTitle icon={BookOpenCheck} tone="violet">
            {t('masteryTitle')}
          </SectionTitle>
          {transcript.masteryBySkill.length === 0 ? (
            <EmptyState message={t('masteryEmpty')} />
          ) : (
            <Card>
              <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
                {transcript.masteryBySkill.map((item, index) => {
                  const label = [item.skill, item.topic].filter(Boolean).join(' · ') || '—';
                  return (
                    <div key={`${index}-${label}`} className="grid gap-1.5">
                      <p className="flex items-baseline justify-between gap-3 font-bold">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{label}</span>
                          {item.cefrLevel ? (
                            <Badge variant="gem" className="shrink-0">
                              {item.cefrLevel}
                            </Badge>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-brand-300">
                          {formatPercent(item.score, locale)}
                        </span>
                      </p>
                      {item.score != null ? (
                        <Progress
                          value={item.score}
                          label={label}
                          barClassName="bg-[linear-gradient(90deg,#8b5cf6,#38bdf8)]"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}
    </section>
  );
}

// ---------- Trang chính (học viên + phụ huynh chọn con) ----------

const selectClass =
  'w-full rounded-2xl border-2 border-night-600 bg-night-950/60 px-4 py-3 text-base font-medium text-ink-100 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/20 sm:max-w-sm';

export function CertificatesFeature() {
  const t = useTranslations('certificates');
  const [childId, setChildId] = useState('');

  // Phụ huynh: con đã liên kết. Học viên tự học → lỗi/rỗng, gọi không studentId.
  const children = useQuery({
    queryKey: ['parent-children'],
    queryFn: endpoints.parentChildren,
    retry: false,
  });
  const childItems = asList(children.data);
  const childStudentId = (child: (typeof childItems)[number]) =>
    str(child, 'studentId') ?? idOf(child);
  const effectiveStudentId =
    childId || (childItems[0] ? childStudentId(childItems[0]) : undefined) || undefined;

  const certificates = useQuery({
    queryKey: ['parent-certificates', effectiveStudentId ?? 'self'],
    queryFn: () => endpoints.parentCertificates(effectiveStudentId),
    enabled: !children.isPending,
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const transcript = useQuery({
    queryKey: ['parent-transcript', effectiveStudentId ?? 'self'],
    queryFn: () => endpoints.parentTranscript(effectiveStudentId),
    enabled: !children.isPending,
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const transcriptData = transcript.data ? parseTranscript(transcript.data) : undefined;
  // Ưu tiên endpoint chứng chỉ; lỗi/rỗng thì dùng certificates kèm trong transcript.
  const fromEndpoint = certificates.data ? parseCertificates(certificates.data) : [];
  const certificateItems =
    fromEndpoint.length > 0 ? fromEndpoint : (transcriptData?.certificates ?? []);

  const bothPending = certificates.isPending && transcript.isPending;
  const bothError = certificates.isError && transcript.isError;

  return (
    <div className="grid gap-10">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        icon={Award}
        tone="gold"
      />

      {childItems.length > 1 ? (
        <div>
          <Label htmlFor="certificates-child">{t('childLabel')}</Label>
          <select
            id="certificates-child"
            value={effectiveStudentId ?? ''}
            onChange={(event) => setChildId(event.target.value)}
            className={selectClass}
          >
            {childItems.map((child, index) => (
              <option key={childStudentId(child) || index} value={childStudentId(child)}>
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

      {bothPending ? (
        <LoadingState rows={2} />
      ) : bothError ? (
        <ErrorState
          error={certificates.error}
          onRetry={() => {
            void certificates.refetch();
            void transcript.refetch();
          }}
        />
      ) : (
        <>
          <section aria-labelledby="certificates-heading" className="grid gap-4">
            <SectionTitle icon={Award} tone="gold" id="certificates-heading">
              {t('certificatesTitle')}
            </SectionTitle>
            {certificates.isPending ? (
              <LoadingState rows={1} />
            ) : certificateItems.length === 0 ? (
              certificates.isError ? (
                <ErrorState
                  error={certificates.error}
                  onRetry={() => void certificates.refetch()}
                />
              ) : (
                <EmptyState message={t('certificatesEmpty')} />
              )
            ) : (
              <div
                className={cn(
                  'grid gap-5',
                  certificates.isFetching && 'opacity-70 transition-opacity',
                )}
                aria-busy={certificates.isFetching}
              >
                {certificateItems.map((certificate, index) => (
                  <CertificateCard
                    key={certificate.id || certificate.verificationCode || index}
                    certificate={certificate}
                  />
                ))}
              </div>
            )}
          </section>

          {transcript.isPending ? (
            <LoadingState rows={2} />
          ) : transcript.isError || !transcriptData ? (
            <ErrorState
              error={transcript.error}
              onRetry={() => void transcript.refetch()}
            />
          ) : (
            <TranscriptSection transcript={transcriptData} />
          )}
        </>
      )}
    </div>
  );
}

// ---------- Xác thực công khai ----------

export function VerifyCertificateFeature({ initialCode = '' }: { initialCode?: string }) {
  const t = useTranslations('certificates');
  const locale = useLocale();
  const [input, setInput] = useState(initialCode);
  const [code, setCode] = useState(initialCode.trim());

  const verification = useQuery({
    queryKey: ['verify-certificate', code],
    queryFn: () => endpoints.verifyCertificate(code),
    enabled: code.length > 0,
    retry: false,
  });
  const result = verification.data
    ? parseCertificateVerification(verification.data)
    : undefined;
  const revoked = result ? isRevoked(result) : false;

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-8">
      <PageHeader
        title={t('verifyTitle')}
        subtitle={t('verifySubtitle')}
        icon={ShieldCheck}
        tone="mint"
      />

      <Card className="relative overflow-hidden">
        <Mascot
          variant="mint"
          mood="think"
          className="pointer-events-none absolute -bottom-5 -right-3 hidden size-28 opacity-90 sm:block"
        />
        <CardContent className="relative grid gap-4 pt-5 sm:pr-28">
          <p className="font-medium leading-relaxed text-ink-300">{t('verifyHint')}</p>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              setCode(input.trim());
            }}
          >
            <div>
              <Label htmlFor="verify-code">{t('verificationCode')}</Label>
              <Input
                id="verify-code"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={t('verifyCodePlaceholder')}
                autoComplete="off"
                className="font-mono tracking-widest"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              variant="mint"
              className="justify-self-start"
              disabled={!input.trim() || verification.isFetching}
            >
              <ShieldCheck aria-hidden /> {t('verifyButton')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {code && verification.isPending ? <LoadingState rows={1} /> : null}

      {code && verification.isError ? (
        <Card className="border-heart-500/40">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
            <IconTile icon={XCircle} tone="rose" className="size-14 !rounded-3xl" iconClassName="size-7" />
            <p className="text-xl font-black text-heart-400">{t('verifyInvalidTitle')}</p>
            <p className="max-w-md font-medium leading-relaxed text-ink-300">
              {t('verifyInvalid')}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {result && !verification.isPending ? (
        <Card
          className={cn(
            'relative overflow-hidden',
            result.valid ? 'border-mint-400/50' : 'border-heart-500/50',
          )}
        >
          <Mascot
            variant={result.valid ? 'mint' : 'rose'}
            mood={result.valid ? 'cheer' : 'sad'}
            className="pointer-events-none absolute -bottom-4 -right-3 hidden size-28 opacity-90 sm:block"
          />
          <CardContent className="relative grid gap-4 pt-5 sm:pr-24">
            <p
              role="status"
              className={cn(
                'flex items-center gap-2.5 text-2xl font-black',
                result.valid ? 'text-mint-300' : 'text-heart-400',
              )}
            >
              {result.valid ? (
                <BadgeCheck className="size-8" aria-hidden />
              ) : (
                <ShieldX className="size-8" aria-hidden />
              )}
              {result.valid
                ? t('verifyValidTitle')
                : revoked
                  ? t('verifyRevokedTitle')
                  : t('verifyInvalidTitle')}
            </p>
            {!result.valid && !result.studentName ? (
              <p className="font-medium leading-relaxed text-ink-300">
                {t('verifyInvalid')}
              </p>
            ) : null}
            {result.studentName ? (
              <p className="text-2xl font-black">{result.studentName}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {result.courseName ? (
                <Badge variant="brand" className="px-3 py-1.5 text-sm">
                  <GraduationCap className="size-4" aria-hidden /> {result.courseName}
                </Badge>
              ) : null}
              {result.className ? (
                <Badge className="px-3 py-1.5 text-sm">
                  {t('class')} {result.className}
                </Badge>
              ) : null}
              {result.cefrLevel ? (
                <Badge variant="gem" className="px-3 py-1.5 text-sm">
                  CEFR {result.cefrLevel}
                </Badge>
              ) : null}
              {result.grade ? (
                <Badge variant="star" className="px-3 py-1.5 text-sm">
                  <Trophy className="size-4" aria-hidden /> {t('grade')}:{' '}
                  {formatGrade(result.grade, locale)}
                </Badge>
              ) : null}
              {result.finalScore != null ? (
                <Badge variant="brand" className="px-3 py-1.5 text-sm">
                  {t('finalScore')}: {formatScore(result.finalScore, locale)}
                </Badge>
              ) : null}
              {result.issuedAt ? (
                <Badge variant="outline" className="px-3 py-1.5 text-sm">
                  {t('issuedAt')}: {formatDate(result.issuedAt, locale)}
                </Badge>
              ) : null}
              {result.certificateNo ? (
                <Badge variant="outline" className="px-3 py-1.5 font-mono text-sm">
                  {t('certificateNo')}: {result.certificateNo}
                </Badge>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
