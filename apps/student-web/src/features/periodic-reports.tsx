'use client';

import { useId, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileBarChart2,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  MessageSquareQuote,
  Printer,
  Sparkles,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, num, str, type ApiRecord } from '@/lib/api/types';
import { cn, formatDate, formatMoney, formatNumber } from '@/lib/utils';

/**
 * Báo cáo tuần/tháng cho phụ huynh (B7) —
 * GET parent/reports/periodic?period=week|month[&studentId=].
 * Parse phòng thủ: backend đang làm song song, field thiếu/null/sai kiểu
 * đều không vỡ thẻ; mục nào không có dữ liệu thì ẩn mục đó.
 */

export type PeriodicPeriod = 'week' | 'month';

export interface LocalizedText {
  vi?: string;
  en?: string;
}

export interface PeriodicReport {
  period?: string;
  periodStart?: string;
  periodEnd?: string;
  generatedAt?: string;
  student: { id?: string; fullName?: string; className?: string; stageName?: string };
  attendance: {
    present?: number;
    late?: number;
    online?: number;
    absentExcused?: number;
    absentUnexcused?: number;
    total?: number;
    /** Phần trăm 0–100 đã chuẩn hóa (backend trả 0–1 cũng quy đổi). */
    rate?: number;
  };
  homework: {
    submitted?: number;
    total?: number;
    rate?: number;
    averageScore?: number;
  };
  learning: {
    attemptsCompleted?: number;
    questionsAnswered?: number;
    correctCount?: number;
    correctRate?: number;
    xpEarned?: number;
    starsEarned?: number;
  };
  mastery: { label: LocalizedText; percent?: number }[];
  strengths: LocalizedText[];
  weaknesses: LocalizedText[];
  teacherComments: { date?: string; source?: string; text: string }[];
  outstandingAmount?: number;
  remainingSessions?: number;
  upcomingSessions: {
    date?: string;
    title?: string;
    teacherName?: string;
    roomName?: string;
  }[];
  highlightsVi: string[];
  concernsVi: string[];
  recommendationsVi: string[];
  summaryVi?: string;
  summaryEn?: string;
  shareTextVi?: string;
}

/** Chuẩn hóa tỉ lệ: 0.92 → 92, 92 → 92, kẹp 0–100; thiếu/sai kiểu → undefined. */
export function normalizePercent(value: number | undefined): number | undefined {
  if (value == null || Number.isNaN(value)) return undefined;
  const percent = value > 0 && value <= 1 ? value * 100 : value;
  return Math.min(100, Math.max(0, percent));
}

/** "92%" / "92,5%" theo locale; không có số → "—". */
export function formatPercent(value: number | undefined, locale: string): string {
  if (value == null || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  return `${new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    maximumFractionDigits: 1,
  }).format(rounded)}%`;
}

function textList(value: unknown): LocalizedText[] {
  if (!Array.isArray(value)) return [];
  const items: LocalizedText[] = [];
  for (const entry of value) {
    if (typeof entry === 'string') {
      if (entry.trim()) items.push({ vi: entry.trim() });
      continue;
    }
    const record = asRecord(entry);
    const vi = str(record, 'textVi', 'nameVi', 'titleVi', 'text', 'name', 'title', 'label');
    const en = str(record, 'textEn', 'nameEn', 'titleEn');
    if (vi || en) items.push({ vi, en });
  }
  return items;
}

function stringList(value: unknown): string[] {
  return textList(value)
    .map((item) => item.vi ?? item.en)
    .filter((item): item is string => Boolean(item));
}

function pickText(item: LocalizedText, locale: string): string | undefined {
  return locale === 'en' ? (item.en ?? item.vi) : (item.vi ?? item.en);
}

export function parsePeriodicReport(raw: unknown): PeriodicReport {
  const record = asRecord(raw);
  const student = asRecord(record['student']);
  const attendance = asRecord(record['attendance']);
  const homework = asRecord(record['homework']);
  const learning = asRecord(record['learning']);

  const mastery = (Array.isArray(record['mastery']) ? record['mastery'] : [])
    .map((entry): { label: LocalizedText; percent?: number } => {
      if (typeof entry === 'string') return { label: { vi: entry } };
      const item = asRecord(entry);
      const label: LocalizedText = {
        vi: str(
          item,
          'nameVi',
          'titleVi',
          'skillName',
          'topicName',
          'skill',
          'topic',
          'name',
          'title',
          'label',
        ),
        en: str(item, 'nameEn', 'titleEn'),
      };
      const percent = normalizePercent(
        num(item, 'masteryPercent', 'percent', 'percentage', 'masteryRate', 'rate', 'score'),
      );
      return { label, percent };
    })
    .filter((item) => item.label.vi || item.label.en);

  const teacherComments = (Array.isArray(record['teacherComments'])
    ? record['teacherComments']
    : []
  )
    .map((entry) => {
      if (typeof entry === 'string') return { text: entry };
      const item = asRecord(entry);
      return {
        date: str(item, 'date', 'createdAt', 'creationTime'),
        source: str(item, 'source', 'teacherName', 'authorName', 'author'),
        text: str(item, 'text', 'comment', 'content', 'note') ?? '',
      };
    })
    .filter((item) => item.text.trim() !== '');

  const upcomingSessions = (Array.isArray(record['upcomingSessions'])
    ? record['upcomingSessions']
    : []
  ).map((entry) => {
    const item = asRecord(entry);
    return {
      date: str(item, 'startTime', 'date', 'sessionDate', 'startAt', 'scheduledAt'),
      title: str(item, 'className', 'title', 'name', 'courseName', 'topic'),
      teacherName: str(item, 'teacherName', 'teacher'),
      roomName: str(item, 'roomName', 'room', 'location', 'branchName'),
    };
  });

  return {
    period: str(record, 'period'),
    periodStart: str(record, 'periodStart', 'startDate', 'from'),
    periodEnd: str(record, 'periodEnd', 'endDate', 'to'),
    generatedAt: str(record, 'generatedAt', 'createdAt', 'creationTime'),
    student: {
      id: str(student, 'id', 'studentId') ?? str(record, 'studentId'),
      fullName:
        str(student, 'fullName', 'studentName', 'name') ?? str(record, 'studentName'),
      className: str(student, 'className', 'class'),
      stageName: str(student, 'stageName', 'stage', 'levelName', 'level'),
    },
    attendance: {
      present: num(attendance, 'present'),
      late: num(attendance, 'late'),
      online: num(attendance, 'online'),
      absentExcused: num(attendance, 'absentExcused', 'excused'),
      absentUnexcused: num(attendance, 'absentUnexcused', 'unexcused'),
      total: num(attendance, 'total', 'totalSessions'),
      rate: normalizePercent(num(attendance, 'rate', 'attendanceRate', 'percent')),
    },
    homework: {
      submitted: num(homework, 'submitted', 'completed'),
      total: num(homework, 'total', 'assigned'),
      rate: normalizePercent(num(homework, 'rate', 'completionRate', 'percent')),
      averageScore: num(homework, 'averageScore', 'avgScore', 'score'),
    },
    learning: {
      attemptsCompleted: num(learning, 'attemptsCompleted', 'attempts'),
      questionsAnswered: num(learning, 'questionsAnswered', 'questions'),
      correctCount: num(learning, 'correctCount', 'correct'),
      correctRate: normalizePercent(num(learning, 'correctRate', 'accuracy', 'rate')),
      xpEarned: num(learning, 'xpEarned', 'xp'),
      starsEarned: num(learning, 'starsEarned', 'stars'),
    },
    mastery,
    strengths: textList(record['strengths']),
    weaknesses: textList(record['weaknesses']),
    teacherComments,
    outstandingAmount: num(record, 'outstandingAmount', 'outstanding', 'debtAmount'),
    remainingSessions: num(record, 'remainingSessions', 'sessionsRemaining'),
    upcomingSessions,
    highlightsVi: stringList(record['highlightsVi'] ?? record['highlights']),
    concernsVi: stringList(record['concernsVi'] ?? record['concerns']),
    recommendationsVi: stringList(
      record['recommendationsVi'] ?? record['recommendations'],
    ),
    summaryVi: str(record, 'summaryVi', 'summary'),
    summaryEn: str(record, 'summaryEn'),
    shareTextVi: str(record, 'shareTextVi', 'shareText'),
  };
}

export function parsePeriodicReports(data: unknown): PeriodicReport[] {
  return asList(data).map(parsePeriodicReport);
}

/**
 * Nội dung gửi Zalo: ưu tiên shareTextVi của backend; thiếu thì tự dựng
 * bản tóm tắt tiếng Việt từ số liệu đã parse để nút copy luôn dùng được.
 */
export function buildShareText(report: PeriodicReport): string {
  if (report.shareTextVi?.trim()) return report.shareTextVi.trim();
  const lines: string[] = [];
  const name = report.student.fullName;
  lines.push(
    `Báo cáo ${report.period === 'month' ? 'tháng' : 'tuần'}${name ? ` của ${name}` : ''} — English Center`,
  );
  if (report.summaryVi) lines.push(report.summaryVi);
  if (report.attendance.rate != null) {
    lines.push(`• Chuyên cần: ${formatPercent(report.attendance.rate, 'vi')}`);
  }
  if (report.homework.submitted != null || report.homework.total != null) {
    lines.push(
      `• Bài tập: ${report.homework.submitted ?? 0}/${report.homework.total ?? 0} bài`,
    );
  }
  if (report.learning.correctRate != null) {
    lines.push(`• Câu đúng: ${formatPercent(report.learning.correctRate, 'vi')}`);
  }
  if (report.learning.xpEarned != null || report.learning.starsEarned != null) {
    lines.push(
      `• Thưởng: ${report.learning.xpEarned ?? 0} XP, ${report.learning.starsEarned ?? 0} sao`,
    );
  }
  for (const item of report.highlightsVi) lines.push(`• ${item}`);
  for (const item of report.recommendationsVi) lines.push(`• Gợi ý: ${item}`);
  if (report.outstandingAmount != null && report.outstandingAmount > 0) {
    lines.push(`• Học phí còn nợ: ${formatMoney(report.outstandingAmount, 'vi')}`);
  }
  if (report.remainingSessions != null) {
    lines.push(`• Buổi học còn lại: ${report.remainingSessions}`);
  }
  return lines.join('\n');
}

/**
 * Copy vào clipboard: Clipboard API trước, lỗi/không hỗ trợ (http, quyền)
 * thì fallback textarea + execCommand. Trả false để UI hiện ô copy tay.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('clipboard unavailable');
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function StatTile({
  icon: Icon,
  label,
  value,
  detail,
  percent,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
  percent?: number;
  tone: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
}) {
  return (
    <div className="periodic-stat grid gap-2 rounded-3xl border border-night-700/80 bg-gradient-to-b from-night-850 to-night-900 p-4">
      <div className="flex items-center gap-2.5">
        <IconTile icon={Icon} tone={tone} className="size-9 shrink-0" iconClassName="size-4.5" />
        <p className="text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
          {label}
        </p>
      </div>
      <p className="text-3xl font-black leading-none tracking-tight">{value}</p>
      {detail ? <p className="text-sm font-semibold text-ink-300">{detail}</p> : null}
      {percent != null ? (
        <Progress value={percent} label={label} className="periodic-progress" />
      ) : null}
    </div>
  );
}

function NoteList({
  icon: Icon,
  title,
  items,
  toneClass,
  viNote,
}: {
  icon: LucideIcon;
  title: string;
  items: string[];
  toneClass: string;
  /** Nhãn rõ khi nội dung chỉ có tiếng Việt mà UI đang tiếng Anh. */
  viNote?: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="grid content-start gap-2">
      <p className={cn('flex flex-wrap items-center gap-2 font-black', toneClass)}>
        <Icon className="size-5" aria-hidden /> {title}
        {viNote ? <Badge variant="outline">{viNote}</Badge> : null}
      </p>
      <ul className="grid gap-1.5">
        {items.map((item, index) => (
          <li
            key={`${index}-${item.slice(0, 24)}`}
            className="rounded-2xl border border-night-700/70 bg-night-950/40 px-3.5 py-2.5 font-medium leading-relaxed text-ink-200"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PeriodicReportCard({
  report,
  period,
}: {
  report: PeriodicReport;
  period: PeriodicPeriod;
}) {
  const t = useTranslations('periodicReport');
  const locale = useLocale();
  const cardRef = useRef<HTMLDivElement>(null);
  const fallbackId = useId();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const isEn = locale === 'en';
  const summary = isEn ? (report.summaryEn ?? report.summaryVi) : (report.summaryVi ?? report.summaryEn);
  const summaryIsViFallback = isEn && !report.summaryEn && Boolean(report.summaryVi);
  const viNote = isEn ? t('viOnlyNote') : undefined;

  const range =
    report.periodStart || report.periodEnd
      ? t('periodRange', {
          from: formatDate(report.periodStart, locale),
          to: formatDate(report.periodEnd, locale),
        })
      : undefined;

  const attendanceChips: { label: string; value?: number; variant: 'mint' | 'coral' | 'brand' | 'star' | 'heart' }[] = [
    { label: t('present'), value: report.attendance.present, variant: 'mint' },
    { label: t('late'), value: report.attendance.late, variant: 'coral' },
    { label: t('online'), value: report.attendance.online, variant: 'brand' },
    { label: t('absentExcused'), value: report.attendance.absentExcused, variant: 'star' },
    { label: t('absentUnexcused'), value: report.attendance.absentUnexcused, variant: 'heart' },
  ];

  const shareText = buildShareText(report);

  const onCopy = async () => {
    const ok = await copyText(shareText);
    setCopyState(ok ? 'copied' : 'failed');
  };

  const onPrint = () => {
    const card = cardRef.current;
    if (!card) return;
    // Print CSS (globals.css): chỉ in thẻ này, A4, nền trắng chữ đậm.
    document.documentElement.classList.add('periodic-print-mode');
    card.classList.add('periodic-print-target');
    const cleanup = () => {
      document.documentElement.classList.remove('periodic-print-mode');
      card.classList.remove('periodic-print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    // Một số trình duyệt không bắn afterprint khi hủy in.
    window.setTimeout(cleanup, 1500);
  };

  const strengths = report.strengths
    .map((item) => pickText(item, locale))
    .filter((item): item is string => Boolean(item));
  const weaknesses = report.weaknesses
    .map((item) => pickText(item, locale))
    .filter((item): item is string => Boolean(item));

  return (
    <div ref={cardRef} className="periodic-report-card">
    <Card className="relative overflow-hidden border-brand-400/30 bg-gradient-to-br from-brand-500/10 via-night-900 to-gem-500/10">
      <Mascot
        variant="mint"
        mood="cheer"
        className="periodic-no-print pointer-events-none absolute -right-3 -top-3 hidden size-28 opacity-90 sm:block"
      />
      <CardContent className="relative grid gap-5 pt-5">
        {/* Đầu thẻ: học viên + kỳ báo cáo */}
        <div className="grid gap-2 sm:pr-24">
          <p className="flex items-center gap-3 text-xl font-black leading-tight">
            <IconTile icon={GraduationCap} tone="mint" className="size-11 shrink-0" iconClassName="size-6" />
            {report.student.fullName ?? t('studentFallback')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="brand">
              <FileBarChart2 className="size-3.5" aria-hidden />
              {period === 'month' ? t('monthReport') : t('weekReport')}
            </Badge>
            {range ? (
              <Badge variant="outline">
                <CalendarDays className="size-3.5" aria-hidden /> {range}
              </Badge>
            ) : null}
            {report.student.className ? <Badge>{report.student.className}</Badge> : null}
            {report.student.stageName ? (
              <Badge variant="gem">{report.student.stageName}</Badge>
            ) : null}
            {report.generatedAt ? (
              <Badge variant="outline">
                {t('generatedAt', { date: formatDate(report.generatedAt, locale, true) })}
              </Badge>
            ) : null}
          </div>
        </div>

        {summary ? (
          <div className="rounded-3xl border border-brand-400/30 bg-brand-500/10 px-4 py-3.5">
            <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-brand-300">
              <Sparkles className="size-4" aria-hidden /> {t('summaryTitle')}
              {summaryIsViFallback ? <Badge variant="outline">{t('viOnlyNote')}</Badge> : null}
            </p>
            <p className="whitespace-pre-line font-semibold leading-relaxed text-ink-100">
              {summary}
            </p>
          </div>
        ) : null}

        {/* Chỉ số chính */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            icon={CalendarCheck2}
            tone="mint"
            label={t('attendance')}
            value={formatPercent(report.attendance.rate, locale)}
            detail={
              report.attendance.present != null || report.attendance.total != null
                ? t('attendanceDetail', {
                    present:
                      (report.attendance.present ?? 0) +
                      (report.attendance.late ?? 0) +
                      (report.attendance.online ?? 0),
                    total: report.attendance.total ?? 0,
                  })
                : undefined
            }
            percent={report.attendance.rate}
          />
          <StatTile
            icon={ClipboardCheck}
            tone="sky"
            label={t('homework')}
            value={
              report.homework.submitted != null || report.homework.total != null
                ? `${report.homework.submitted ?? 0}/${report.homework.total ?? 0}`
                : formatPercent(report.homework.rate, locale)
            }
            detail={[
              report.homework.rate != null
                ? t('homeworkRate', { rate: formatPercent(report.homework.rate, locale) })
                : undefined,
              report.homework.averageScore != null
                ? t('averageScore', {
                    score: formatNumber(
                      Math.round(report.homework.averageScore * 10) / 10,
                      locale,
                    ),
                  })
                : undefined,
            ]
              .filter(Boolean)
              .join(' · ') || undefined}
            percent={report.homework.rate}
          />
          <StatTile
            icon={Target}
            tone="violet"
            label={t('correctRate')}
            value={formatPercent(report.learning.correctRate, locale)}
            detail={
              report.learning.correctCount != null ||
              report.learning.questionsAnswered != null
                ? t('correctDetail', {
                    correct: report.learning.correctCount ?? 0,
                    total: report.learning.questionsAnswered ?? 0,
                  })
                : undefined
            }
            percent={report.learning.correctRate}
          />
          <StatTile
            icon={Zap}
            tone="gold"
            label={t('rewards')}
            value={`${formatNumber(report.learning.xpEarned, locale)} XP`}
            detail={[
              report.learning.starsEarned != null
                ? t('starsEarned', { count: report.learning.starsEarned })
                : undefined,
              report.learning.attemptsCompleted != null
                ? t('attemptsCompleted', { count: report.learning.attemptsCompleted })
                : undefined,
            ]
              .filter(Boolean)
              .join(' · ') || undefined}
          />
        </div>

        {attendanceChips.some((chip) => chip.value != null) ? (
          <div className="flex flex-wrap gap-2" aria-label={t('attendanceBreakdown')}>
            {attendanceChips
              .filter((chip) => chip.value != null)
              .map((chip) => (
                <Badge key={chip.label} variant={chip.variant}>
                  {chip.label}: {chip.value}
                </Badge>
              ))}
          </div>
        ) : null}

        {report.mastery.length > 0 ? (
          <div className="grid gap-2.5">
            <p className="flex items-center gap-2 font-black text-gem-300">
              <BookOpenCheck className="size-5" aria-hidden /> {t('masteryTitle')}
            </p>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {report.mastery.slice(0, 8).map((item, index) => {
                const label = pickText(item.label, locale) ?? '—';
                return (
                  <li key={`${index}-${label}`} className="grid gap-1.5">
                    <p className="flex items-baseline justify-between gap-3 font-bold">
                      <span className="min-w-0 truncate">{label}</span>
                      <span className="shrink-0 text-brand-300">
                        {formatPercent(item.percent, locale)}
                      </span>
                    </p>
                    {item.percent != null ? (
                      <Progress
                        value={item.percent}
                        label={label}
                        className="periodic-progress"
                        barClassName="bg-[linear-gradient(90deg,#8b5cf6,#38bdf8)]"
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {strengths.length > 0 || weaknesses.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <NoteList
              icon={TrendingUp}
              title={t('strengthsTitle')}
              items={strengths}
              toneClass="text-mint-300"
            />
            <NoteList
              icon={TrendingDown}
              title={t('weaknessesTitle')}
              items={weaknesses}
              toneClass="text-coral-300"
            />
          </div>
        ) : null}

        {report.teacherComments.length > 0 ? (
          <div className="grid gap-2.5">
            <p className="flex items-center gap-2 font-black text-star-300">
              <MessageSquareQuote className="size-5" aria-hidden /> {t('teacherCommentsTitle')}
            </p>
            <ul className="grid gap-2">
              {report.teacherComments.map((comment, index) => (
                <li
                  key={`${index}-${comment.text.slice(0, 24)}`}
                  className="rounded-2xl border border-star-400/25 bg-star-400/5 px-4 py-3"
                >
                  <p className="whitespace-pre-line font-medium leading-relaxed text-ink-100">
                    {comment.text}
                  </p>
                  {comment.source || comment.date ? (
                    <p className="mt-1 text-sm font-semibold text-ink-400">
                      {[comment.source, comment.date ? formatDate(comment.date, locale) : undefined]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {report.highlightsVi.length > 0 ||
        report.concernsVi.length > 0 ||
        report.recommendationsVi.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            <NoteList
              icon={Star}
              title={t('highlightsTitle')}
              items={report.highlightsVi}
              toneClass="text-star-300"
              viNote={viNote}
            />
            <NoteList
              icon={AlertTriangle}
              title={t('concernsTitle')}
              items={report.concernsVi}
              toneClass="text-heart-400"
              viNote={viNote}
            />
            <NoteList
              icon={Lightbulb}
              title={t('recommendationsTitle')}
              items={report.recommendationsVi}
              toneClass="text-brand-300"
              viNote={viNote}
            />
          </div>
        ) : null}

        {/* Học phí + buổi còn lại + lịch sắp tới */}
        {report.outstandingAmount != null ||
        report.remainingSessions != null ||
        report.upcomingSessions.length > 0 ? (
          <div className="grid gap-4 rounded-3xl border border-night-700/80 bg-night-950/40 p-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {report.outstandingAmount != null ? (
                <p className="flex items-center gap-2.5">
                  <IconTile
                    icon={Wallet}
                    tone={report.outstandingAmount > 0 ? 'rose' : 'mint'}
                    className="size-9"
                    iconClassName="size-4.5"
                  />
                  <span className="grid">
                    <span className="text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
                      {t('outstanding')}
                    </span>
                    <span
                      className={cn(
                        'text-lg font-black leading-tight',
                        report.outstandingAmount > 0 ? 'text-heart-400' : 'text-mint-300',
                      )}
                    >
                      {report.outstandingAmount > 0
                        ? formatMoney(report.outstandingAmount, locale)
                        : t('noOutstanding')}
                    </span>
                  </span>
                </p>
              ) : null}
              {report.remainingSessions != null ? (
                <p className="flex items-center gap-2.5">
                  <IconTile icon={CalendarDays} tone="sky" className="size-9" iconClassName="size-4.5" />
                  <span className="grid">
                    <span className="text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
                      {t('remainingSessions')}
                    </span>
                    <span className="text-lg font-black leading-tight">
                      {t('remainingSessionsValue', { count: report.remainingSessions })}
                    </span>
                  </span>
                </p>
              ) : null}
              {report.outstandingAmount != null && report.outstandingAmount > 0 ? (
                <Button asChild variant="star" className="periodic-no-print ml-auto">
                  <Link href="/tuition">
                    <Wallet aria-hidden /> {t('payCta')}
                  </Link>
                </Button>
              ) : null}
            </div>

            {report.upcomingSessions.length > 0 ? (
              <div className="grid gap-2">
                <p className="flex items-center gap-2 font-black text-brand-300">
                  <CalendarDays className="size-5" aria-hidden /> {t('upcomingTitle')}
                </p>
                <ul className="grid gap-1.5">
                  {report.upcomingSessions.slice(0, 5).map((session, index) => (
                    <li
                      key={`${index}-${session.date ?? ''}-${session.title ?? ''}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-night-700/70 bg-night-900/60 px-3.5 py-2.5 font-semibold text-ink-200"
                    >
                      {session.date ? (
                        <Badge variant="brand">{formatDate(session.date, locale, true)}</Badge>
                      ) : null}
                      <span>{session.title ?? t('sessionFallback')}</span>
                      {session.teacherName ? (
                        <span className="text-ink-400">{session.teacherName}</span>
                      ) : null}
                      {session.roomName ? (
                        <span className="text-ink-400">{session.roomName}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Hành động: copy Zalo + in/lưu PDF (không in kèm nút) */}
        <div className="periodic-no-print grid gap-3">
          <div className="flex flex-wrap gap-3">
            <Button size="lg" variant="mint" onClick={() => void onCopy()}>
              <Copy aria-hidden /> {t('copyZalo')}
            </Button>
            <Button size="lg" variant="secondary" onClick={onPrint}>
              <Printer aria-hidden /> {t('printPdf')}
            </Button>
            {copyState === 'copied' ? (
              <p role="status" className="flex items-center gap-1.5 self-center font-bold text-mint-300">
                <CheckCircle2 className="size-5" aria-hidden /> {t('copied')}
              </p>
            ) : null}
          </div>
          {copyState === 'failed' ? (
            <div className="grid gap-2">
              <p role="alert" className="flex items-center gap-1.5 font-bold text-coral-300">
                <HeartHandshake className="size-5" aria-hidden /> {t('copyFailed')}
              </p>
              <Textarea
                id={fallbackId}
                aria-label={t('copyFallbackLabel')}
                readOnly
                value={shareText}
                rows={6}
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
    </div>
  );
}

export function PeriodicReportsSection() {
  const t = useTranslations('periodicReport');
  const [period, setPeriod] = useState<PeriodicPeriod>('week');
  const reports = useQuery({
    queryKey: ['parent-periodic-reports', period],
    queryFn: () => endpoints.parentPeriodicReports(period),
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const items = reports.data ? parsePeriodicReports(reports.data) : [];

  return (
    <section aria-labelledby="periodic-reports-heading">
      <SectionTitle
        icon={FileBarChart2}
        tone="violet"
        id="periodic-reports-heading"
        action={
          <div
            role="group"
            aria-label={t('periodToggleLabel')}
            className="flex rounded-full border border-night-600 bg-night-950/60 p-1"
          >
            {(['week', 'month'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-extrabold transition',
                  period === value
                    ? 'bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] text-white shadow-[0_3px_0_#4c1d95]'
                    : 'text-ink-300 hover:text-ink-100',
                )}
              >
                {value === 'week' ? t('week') : t('month')}
              </button>
            ))}
          </div>
        }
      >
        {t('title')}
      </SectionTitle>
      <p className="-mt-1 mb-4 max-w-2xl font-medium text-ink-300">{t('subtitle')}</p>

      {reports.isPending ? (
        <LoadingState rows={2} />
      ) : reports.isError ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <div
          className={cn('grid gap-5', reports.isFetching && 'opacity-70 transition-opacity')}
          aria-busy={reports.isFetching}
        >
          {items.map((report, index) => (
            <PeriodicReportCard
              key={report.student.id || `${index}-${report.student.fullName ?? ''}`}
              report={report}
              period={period}
            />
          ))}
        </div>
      )}
    </section>
  );
}
