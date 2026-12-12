import { asArray, asRecord, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * Báo cáo tuần/tháng cho phụ huynh (B7).
 * GET api/english-center/parent/reports/periodic?period=week|month&studentId={guid?}
 * → { items: [{ period, periodStart, periodEnd, generatedAt,
 *     student: { id, fullName, ... },
 *     attendance: { present, late, online, absentExcused, absentUnexcused, total, rate },
 *     homework: { submitted, total, rate, averageScore },
 *     learning: { attemptsCompleted, questionsAnswered, correctCount, correctRate,
 *                 xpEarned, starsEarned },
 *     mastery: [], strengths: [], weaknesses: [],
 *     teacherComments: [{ date, source, text }],
 *     outstandingAmount, remainingSessions, upcomingSessions: [],
 *     highlightsVi: [], concernsVi: [], recommendationsVi: [],
 *     summaryVi, summaryEn, shareTextVi }] }
 * Parse phòng thủ như các DTO khác: rate có thể là 0–1 hoặc 0–100, mảng
 * điểm mạnh/yếu/mastery có thể là chuỗi hoặc object, field thiếu → null/rỗng
 * thay vì 0 gây hiểu nhầm.
 */
export type ReportPeriod = 'week' | 'month';

export interface SkillPoint {
  label: string;
  /** 0–100, null khi backend không kèm điểm. */
  scorePercent: number | null;
}

export interface TeacherComment {
  date: string;
  source: string;
  text: string;
}

export interface UpcomingSession {
  title: string;
  date: string;
}

export interface PeriodicReport {
  /** Khóa ổn định cho list: studentId + kỳ. */
  key: string;
  period: ReportPeriod;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  studentId: string;
  studentName: string;
  studentMeta: string;
  attendance: {
    present: number;
    late: number;
    online: number;
    absentExcused: number;
    absentUnexcused: number;
    total: number;
    /** 0–100, null khi chưa có buổi nào. */
    ratePercent: number | null;
  };
  homework: {
    submitted: number;
    total: number;
    ratePercent: number | null;
    averageScore: number | null;
  };
  learning: {
    attemptsCompleted: number;
    questionsAnswered: number;
    correctCount: number;
    correctRatePercent: number | null;
    xpEarned: number;
    starsEarned: number;
  };
  mastery: SkillPoint[];
  strengths: SkillPoint[];
  weaknesses: SkillPoint[];
  teacherComments: TeacherComment[];
  outstandingAmount: number;
  remainingSessions: number | null;
  upcomingSessions: UpcomingSession[];
  highlightsVi: string[];
  highlightsEn: string[];
  concernsVi: string[];
  concernsEn: string[];
  recommendationsVi: string[];
  recommendationsEn: string[];
  summaryVi: string;
  summaryEn: string;
  shareTextVi: string;
  shareTextEn: string;
}

/** Số có thể null/thiếu từ backend → null thay vì 0 gây hiểu nhầm. */
function pickNumOrNull(rec: AnyRecord, keys: string[]): number | null {
  const value = pickNum(rec, keys, Number.NaN);
  return Number.isFinite(value) ? value : null;
}

/**
 * Chuẩn hoá tỉ lệ về phần trăm 0–100: backend có thể gửi 0–1 hoặc 0–100.
 * Thiếu rate thì suy từ tử/mẫu khi mẫu > 0.
 */
export function toPercent(
  rate: number | null,
  numerator?: number,
  denominator?: number,
): number | null {
  if (rate !== null && Number.isFinite(rate)) {
    const percent = rate <= 1 ? rate * 100 : rate;
    return Math.round(Math.min(100, Math.max(0, percent)));
  }
  if (numerator !== undefined && denominator !== undefined && denominator > 0) {
    return Math.round(Math.min(100, Math.max(0, (numerator / denominator) * 100)));
  }
  return null;
}

/** Mảng chuỗi phòng thủ: phần tử có thể là string hoặc object {text/title/...}. */
export function parseStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push(entry.trim());
    } else if (entry && typeof entry === 'object') {
      const text = pickStr(asRecord(entry), ['text', 'title', 'name', 'label', 'description']);
      if (text) out.push(text);
    }
  }
  return out;
}

/** Điểm mạnh/yếu/mastery: chuỗi thuần hoặc {skill/topic/name, score}. */
export function parseSkillPoints(value: unknown): SkillPoint[] {
  if (!Array.isArray(value)) return [];
  const out: SkillPoint[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push({ label: entry.trim(), scorePercent: null });
    } else if (entry && typeof entry === 'object') {
      const rec = asRecord(entry);
      const label = pickStr(rec, ['skill', 'topic', 'name', 'title', 'label', 'text']);
      if (!label) continue;
      const cefr = pickStr(rec, ['cefrLevel', 'level']);
      out.push({
        label: cefr && !label.includes(cefr) ? `${label} · ${cefr}` : label,
        scorePercent: toPercent(pickNumOrNull(rec, ['scorePercent', 'score', 'mastery', 'rate'])),
      });
    }
  }
  return out;
}

export function parsePeriodicReport(rec: AnyRecord): PeriodicReport | null {
  const student = asRecord(rec.student);
  const studentId = pickStr(student, ['id', 'Id']) || pickStr(rec, ['studentId']);
  const studentName =
    pickStr(student, ['fullName', 'name', 'displayName']) ||
    [pickStr(student, ['firstName']), pickStr(student, ['lastName', 'surname'])]
      .filter(Boolean)
      .join(' ') ||
    pickStr(rec, ['studentName']);
  if (!studentId && !studentName) return null;

  const period: ReportPeriod =
    pickStr(rec, ['period']).toLowerCase() === 'month' ? 'month' : 'week';
  const periodStart = pickStr(rec, ['periodStart', 'startDate', 'from']);
  const periodEnd = pickStr(rec, ['periodEnd', 'endDate', 'to']);

  const att = asRecord(rec.attendance);
  const present = pickNum(att, ['present', 'presentCount']);
  const late = pickNum(att, ['late', 'lateCount']);
  const online = pickNum(att, ['online', 'onlineCount']);
  const absentExcused = pickNum(att, ['absentExcused', 'excusedCount']);
  const absentUnexcused = pickNum(att, ['absentUnexcused', 'unexcusedCount']);
  const attTotal =
    pickNumOrNull(att, ['total', 'totalSessions']) ??
    present + late + online + absentExcused + absentUnexcused;

  const hw = asRecord(rec.homework);
  const hwSubmitted = pickNum(hw, ['submitted', 'submittedCount', 'completed']);
  const hwTotal = pickNum(hw, ['total', 'totalCount', 'assigned']);

  const learning = asRecord(rec.learning);
  const questionsAnswered = pickNum(learning, ['questionsAnswered', 'totalQuestions']);
  const correctCount = pickNum(learning, ['correctCount', 'correct']);

  return {
    key: `${studentId || studentName}-${period}-${periodStart}`,
    period,
    periodStart,
    periodEnd,
    generatedAt: pickStr(rec, ['generatedAt', 'createdAt']),
    studentId,
    studentName,
    studentMeta: [pickStr(student, ['code', 'studentCode']), pickStr(student, ['className'])]
      .filter(Boolean)
      .join(' · '),
    attendance: {
      present,
      late,
      online,
      absentExcused,
      absentUnexcused,
      total: attTotal,
      ratePercent: toPercent(
        pickNumOrNull(att, ['rate', 'attendanceRate']),
        present + late + online,
        attTotal,
      ),
    },
    homework: {
      submitted: hwSubmitted,
      total: hwTotal,
      ratePercent: toPercent(pickNumOrNull(hw, ['rate', 'completionRate']), hwSubmitted, hwTotal),
      averageScore: pickNumOrNull(hw, ['averageScore', 'avgScore']),
    },
    learning: {
      attemptsCompleted: pickNum(learning, ['attemptsCompleted', 'attempts', 'lessonsCompleted']),
      questionsAnswered,
      correctCount,
      correctRatePercent: toPercent(
        pickNumOrNull(learning, ['correctRate', 'accuracy']),
        correctCount,
        questionsAnswered,
      ),
      xpEarned: pickNum(learning, ['xpEarned', 'xp']),
      starsEarned: pickNum(learning, ['starsEarned', 'stars']),
    },
    mastery: parseSkillPoints(rec.mastery),
    strengths: parseSkillPoints(rec.strengths),
    weaknesses: parseSkillPoints(rec.weaknesses),
    teacherComments: asArray(rec, 'teacherComments')
      .map((c) => ({
        date: pickStr(c, ['date', 'createdAt', 'commentDate']),
        source: pickStr(c, ['source', 'teacherName', 'author']),
        text: pickStr(c, ['text', 'comment', 'content']),
      }))
      .filter((c) => c.text),
    outstandingAmount: pickNum(rec, ['outstandingAmount', 'outstanding']),
    remainingSessions: pickNumOrNull(rec, ['remainingSessions']),
    upcomingSessions: asArray(rec, 'upcomingSessions')
      .map((s) => ({
        title: pickStr(s, ['topic', 'className', 'title', 'name']),
        date: pickStr(s, ['date', 'startTime', 'startsAt', 'sessionDate']),
      }))
      .filter((s) => s.title || s.date),
    highlightsVi: parseStringList(rec.highlightsVi ?? rec.highlights),
    highlightsEn: parseStringList(rec.highlightsEn),
    concernsVi: parseStringList(rec.concernsVi ?? rec.concerns),
    concernsEn: parseStringList(rec.concernsEn),
    recommendationsVi: parseStringList(rec.recommendationsVi ?? rec.recommendations),
    recommendationsEn: parseStringList(rec.recommendationsEn),
    summaryVi: pickStr(rec, ['summaryVi', 'summary']),
    summaryEn: pickStr(rec, ['summaryEn']),
    shareTextVi: pickStr(rec, ['shareTextVi', 'shareText']),
    shareTextEn: pickStr(rec, ['shareTextEn']),
  };
}

export function parsePeriodicReports(data: unknown): PeriodicReport[] {
  return asArray(data, 'items', 'reports')
    .map(parsePeriodicReport)
    .filter((r): r is PeriodicReport => r !== null);
}

/** Chọn bản theo ngôn ngữ UI, thiếu thì lùi về bản còn lại (backend chủ yếu gửi Vi). */
export function localizedList(vi: string[], en: string[], language: string): string[] {
  if (language.startsWith('en')) return en.length ? en : vi;
  return vi.length ? vi : en;
}

export function localizedSummary(report: PeriodicReport, language: string): string {
  if (language.startsWith('en')) return report.summaryEn || report.summaryVi;
  return report.summaryVi || report.summaryEn;
}

export interface ShareLabels {
  title: string;
  attendance: string;
  homework: string;
  correctRate: string;
  xp: string;
  stars: string;
}

/**
 * Nội dung chia sẻ: ưu tiên shareTextVi/shareTextEn backend soạn sẵn (gửi
 * Zalo qua share sheet); thiếu thì tự dựng từ số liệu đã parse.
 */
export function buildShareText(
  report: PeriodicReport,
  language: string,
  labels: ShareLabels,
): string {
  const provided = language.startsWith('en')
    ? report.shareTextEn || report.shareTextVi
    : report.shareTextVi || report.shareTextEn;
  if (provided) return provided;

  const lines: string[] = [`${labels.title} — ${report.studentName}`];
  const summary = localizedSummary(report, language);
  if (summary) lines.push(summary);
  if (report.attendance.ratePercent !== null) {
    lines.push(`${labels.attendance}: ${report.attendance.ratePercent}%`);
  }
  if (report.homework.total > 0) {
    lines.push(`${labels.homework}: ${report.homework.submitted}/${report.homework.total}`);
  }
  if (report.learning.correctRatePercent !== null) {
    lines.push(`${labels.correctRate}: ${report.learning.correctRatePercent}%`);
  }
  if (report.learning.xpEarned > 0 || report.learning.starsEarned > 0) {
    lines.push(
      `${labels.xp}: ${report.learning.xpEarned} · ${labels.stars}: ${report.learning.starsEarned}`,
    );
  }
  return lines.join('\n');
}

/** "07/12 – 13/12/2026" cho chip kỳ báo cáo; thiếu ngày → ''. */
export function formatPeriodRange(
  periodStart: string,
  periodEnd: string,
  language: string,
): string {
  const fmt = (value: string, withYear: boolean): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
      day: '2-digit',
      month: '2-digit',
      ...(withYear ? { year: 'numeric' as const } : {}),
    });
  };
  const start = fmt(periodStart, false);
  const end = fmt(periodEnd, true);
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

/** Điểm trung bình bài tập: giữ tối đa 1 chữ số thập phân, bỏ ".0". */
export function formatScore(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  return String(Math.round(value * 10) / 10);
}
