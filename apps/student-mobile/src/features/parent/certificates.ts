import { asArray, asRecord, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';
import { formatScore, toPercent } from './periodic-report';

/**
 * Chứng chỉ hoàn thành khóa + bảng điểm chia sẻ (B10).
 * Contract backend (camelCase, prefix api/english-center):
 * - GET parent/certificates?studentId= -> { items: Certificate[] }
 * - GET parent/transcript?studentId=   -> Transcript
 * Parse phòng thủ như các DTO khác: phần trăm có thể là 0–1 hoặc 0–100,
 * field thiếu → null/rỗng thay vì 0 gây hiểu nhầm, status/grade lạ giữ
 * nguyên để UI hiển thị thay vì nuốt mất.
 */
export type CertificateStatus = 'Issued' | 'Revoked' | string;
export type CertificateGrade = 'Excellent' | 'Good' | 'Fair' | 'Pass' | string;

export interface Certificate {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  classId: string;
  className: string;
  courseId: string;
  courseName: string;
  certificateNo: string;
  verificationCode: string;
  status: CertificateStatus;
  issuedAt: string;
  /** Điểm tổng kết thô từ backend (thang do backend chốt), null khi thiếu. */
  finalScore: number | null;
  grade: CertificateGrade;
  cefrLevel: string;
  attendancePercent: number | null;
  homeworkPercent: number | null;
  examPercent: number | null;
  masteryPercent: number | null;
  revokeReason: string;
  note: string;
}

export interface TranscriptClass {
  classId: string;
  className: string;
  courseId: string;
  courseName: string;
  courseCefrLevel: string;
  status: string;
  enrolledAt: string;
  attendancePercent: number | null;
  homeworkPercent: number | null;
  examPercent: number | null;
  masteryPercent: number | null;
  finalScore: number | null;
  grade: CertificateGrade;
}

export interface TranscriptExam {
  examId: string;
  title: string;
  type: string;
  score: number | null;
  maxScore: number | null;
  percent: number | null;
  cefrResult: string;
  submittedAt: string;
}

export interface TranscriptMastery {
  skill: string;
  topic: string;
  cefrLevel: string;
  /** 0–100, null khi backend không kèm điểm. */
  scorePercent: number | null;
}

export interface Transcript {
  studentId: string;
  studentName: string;
  studentCode: string;
  cefrLevel: string;
  classes: TranscriptClass[];
  exams: TranscriptExam[];
  masteryBySkill: TranscriptMastery[];
  certificates: Certificate[];
}

/** Số có thể null/thiếu từ backend → null thay vì 0 gây hiểu nhầm. */
function pickNumOrNull(rec: AnyRecord, keys: string[]): number | null {
  const value = pickNum(rec, keys, Number.NaN);
  return Number.isFinite(value) ? value : null;
}

/** Chuẩn hoá status/grade về đúng casing contract, giá trị lạ giữ nguyên. */
function normalizeEnum(value: string, known: string[]): string {
  const match = known.find((k) => k.toLowerCase() === value.trim().toLowerCase());
  return match ?? value.trim();
}

export function parseCertificate(rec: AnyRecord): Certificate | null {
  const id = pickStr(rec, ['id', 'Id']);
  const certificateNo = pickStr(rec, ['certificateNo', 'certificateNumber', 'code']);
  const courseName = pickStr(rec, ['courseName']);
  const className = pickStr(rec, ['className']);
  if (!id && !certificateNo && !courseName && !className) return null;
  return {
    id,
    studentId: pickStr(rec, ['studentId']),
    studentName: pickStr(rec, ['studentName', 'fullName']),
    studentCode: pickStr(rec, ['studentCode']),
    classId: pickStr(rec, ['classId']),
    className,
    courseId: pickStr(rec, ['courseId']),
    courseName,
    certificateNo,
    verificationCode: pickStr(rec, ['verificationCode', 'verifyCode']),
    status: normalizeEnum(pickStr(rec, ['status'], 'Issued'), ['Issued', 'Revoked']),
    issuedAt: pickStr(rec, ['issuedAt', 'issueDate', 'createdAt']),
    finalScore: pickNumOrNull(rec, ['finalScore', 'score']),
    grade: normalizeEnum(pickStr(rec, ['grade', 'classification']), [
      'Excellent',
      'Good',
      'Fair',
      'Pass',
    ]),
    cefrLevel: pickStr(rec, ['cefrLevel', 'level']),
    attendancePercent: toPercent(pickNumOrNull(rec, ['attendancePercent', 'attendanceRate'])),
    homeworkPercent: toPercent(pickNumOrNull(rec, ['homeworkPercent', 'homeworkRate'])),
    examPercent: toPercent(pickNumOrNull(rec, ['examPercent', 'examRate'])),
    masteryPercent: toPercent(pickNumOrNull(rec, ['masteryPercent', 'masteryRate'])),
    revokeReason: pickStr(rec, ['revokeReason', 'revokedReason']),
    note: pickStr(rec, ['note', 'remark']),
  };
}

/** Chứng chỉ còn hiệu lực trước, mới cấp trước; đã thu hồi xếp cuối. */
export function sortCertificates(items: Certificate[]): Certificate[] {
  return [...items].sort((a, b) => {
    const revoked = Number(a.status === 'Revoked') - Number(b.status === 'Revoked');
    if (revoked !== 0) return revoked;
    return b.issuedAt.localeCompare(a.issuedAt);
  });
}

export function parseCertificates(data: unknown): Certificate[] {
  return sortCertificates(
    asArray(data, 'items', 'certificates')
      .map(parseCertificate)
      .filter((c): c is Certificate => c !== null),
  );
}

/**
 * Gộp danh sách chứng chỉ từ endpoint riêng và từ transcript (dự phòng khi
 * một trong hai lỗi/rỗng): trùng id hoặc số hiệu thì giữ bản đầu tiên.
 */
export function mergeCertificates(primary: Certificate[], fallback: Certificate[]): Certificate[] {
  const seen = new Set<string>();
  const out: Certificate[] = [];
  for (const cert of [...primary, ...fallback]) {
    const key = cert.id || cert.certificateNo || cert.verificationCode;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    out.push(cert);
  }
  return sortCertificates(out);
}

function parseTranscriptClass(rec: AnyRecord): TranscriptClass | null {
  const className = pickStr(rec, ['className', 'name']);
  const courseName = pickStr(rec, ['courseName']);
  if (!className && !courseName) return null;
  return {
    classId: pickStr(rec, ['classId', 'id']),
    className,
    courseId: pickStr(rec, ['courseId']),
    courseName,
    courseCefrLevel: pickStr(rec, ['courseCefrLevel', 'cefrLevel', 'level']),
    status: pickStr(rec, ['status']),
    enrolledAt: pickStr(rec, ['enrolledAt', 'enrollmentDate', 'createdAt']),
    attendancePercent: toPercent(pickNumOrNull(rec, ['attendancePercent', 'attendanceRate'])),
    homeworkPercent: toPercent(pickNumOrNull(rec, ['homeworkPercent', 'homeworkRate'])),
    examPercent: toPercent(pickNumOrNull(rec, ['examPercent', 'examRate'])),
    masteryPercent: toPercent(pickNumOrNull(rec, ['masteryPercent', 'masteryRate'])),
    finalScore: pickNumOrNull(rec, ['finalScore', 'score']),
    grade: normalizeEnum(pickStr(rec, ['grade', 'classification']), [
      'Excellent',
      'Good',
      'Fair',
      'Pass',
    ]),
  };
}

function parseTranscriptExam(rec: AnyRecord): TranscriptExam | null {
  const title = pickStr(rec, ['title', 'name', 'examTitle']);
  if (!title && !pickStr(rec, ['examId', 'id'])) return null;
  const score = pickNumOrNull(rec, ['score']);
  const maxScore = pickNumOrNull(rec, ['maxScore', 'totalScore']);
  return {
    examId: pickStr(rec, ['examId', 'id']),
    title,
    type: pickStr(rec, ['type', 'examType']),
    score,
    maxScore,
    percent: toPercent(
      pickNumOrNull(rec, ['percent', 'scorePercent']),
      score ?? undefined,
      maxScore ?? undefined,
    ),
    cefrResult: pickStr(rec, ['cefrResult', 'cefrLevel', 'level']),
    submittedAt: pickStr(rec, ['submittedAt', 'completedAt', 'createdAt']),
  };
}

function parseTranscriptMastery(rec: AnyRecord): TranscriptMastery | null {
  const skill = pickStr(rec, ['skill', 'name', 'title']);
  const topic = pickStr(rec, ['topic']);
  if (!skill && !topic) return null;
  return {
    skill,
    topic,
    cefrLevel: pickStr(rec, ['cefrLevel', 'level']),
    scorePercent: toPercent(pickNumOrNull(rec, ['score', 'scorePercent', 'mastery'])),
  };
}

export function parseTranscript(data: unknown): Transcript | null {
  const rec = asRecord(data);
  if (!Object.keys(rec).length) return null;
  const studentId = pickStr(rec, ['studentId', 'id']);
  const studentName = pickStr(rec, ['studentName', 'fullName', 'name']);
  const classes = asArray(rec, 'classes')
    .map(parseTranscriptClass)
    .filter((c): c is TranscriptClass => c !== null);
  const exams = asArray(rec, 'exams')
    .map(parseTranscriptExam)
    .filter((e): e is TranscriptExam => e !== null)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const masteryBySkill = asArray(rec, 'masteryBySkill', 'mastery')
    .map(parseTranscriptMastery)
    .filter((m): m is TranscriptMastery => m !== null);
  const certificates = parseCertificates(rec.certificates);
  if (!studentId && !studentName && !classes.length && !exams.length && !certificates.length) {
    return null;
  }
  return {
    studentId,
    studentName,
    studentCode: pickStr(rec, ['studentCode', 'code']),
    cefrLevel: pickStr(rec, ['cefrLevel', 'level']),
    classes,
    exams,
    masteryBySkill,
    certificates,
  };
}

/** Bảng điểm có gì để hiển thị không (để quyết định empty state). */
export function transcriptHasContent(transcript: Transcript | null): boolean {
  return Boolean(
    transcript &&
    (transcript.classes.length || transcript.exams.length || transcript.masteryBySkill.length),
  );
}

export interface CertificateShareLabels {
  /** Ví dụ: "Chứng chỉ hoàn thành khóa học". */
  title: string;
  student: string;
  course: string;
  className: string;
  grade: string;
  /** Nhãn xếp loại đã dịch theo grade của chứng chỉ. */
  gradeLabel: string;
  finalScore: string;
  issuedAt: string;
  /** Ngày cấp đã format theo ngôn ngữ UI. */
  issuedAtLabel: string;
  certificateNo: string;
  verificationCode: string;
  revoked: string;
  revokeReason: string;
}

/**
 * Nội dung chia sẻ chứng chỉ (Zalo qua share sheet): luôn kèm số hiệu +
 * mã xác thực để bên nhận kiểm chứng; chứng chỉ đã thu hồi ghi rõ trạng
 * thái để không chia sẻ gây hiểu nhầm là còn hiệu lực.
 */
export function buildCertificateShareText(
  cert: Certificate,
  labels: CertificateShareLabels,
): string {
  const lines: string[] = [labels.title];
  if (cert.studentName) {
    lines.push(
      `${labels.student}: ${cert.studentName}${cert.studentCode ? ` (${cert.studentCode})` : ''}`,
    );
  }
  if (cert.courseName) {
    lines.push(
      `${labels.course}: ${cert.courseName}${cert.cefrLevel ? ` · ${cert.cefrLevel}` : ''}`,
    );
  }
  if (cert.className) lines.push(`${labels.className}: ${cert.className}`);
  if (labels.gradeLabel) lines.push(`${labels.grade}: ${labels.gradeLabel}`);
  if (cert.finalScore !== null) {
    lines.push(`${labels.finalScore}: ${formatScore(cert.finalScore)}`);
  }
  if (labels.issuedAtLabel) lines.push(`${labels.issuedAt}: ${labels.issuedAtLabel}`);
  if (cert.certificateNo) lines.push(`${labels.certificateNo}: ${cert.certificateNo}`);
  if (cert.verificationCode) {
    lines.push(`${labels.verificationCode}: ${cert.verificationCode}`);
  }
  if (cert.status === 'Revoked') {
    lines.push(
      cert.revokeReason
        ? `${labels.revoked} — ${labels.revokeReason}: ${cert.revokeReason}`
        : labels.revoked,
    );
  }
  return lines.join('\n');
}
