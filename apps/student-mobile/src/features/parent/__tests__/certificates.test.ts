import {
  buildCertificateShareText,
  mergeCertificates,
  parseCertificates,
  parseTranscript,
  transcriptHasContent,
} from '../certificates';

const labels = {
  title: 'Chứng chỉ hoàn thành khóa học',
  student: 'Học viên',
  course: 'Khóa học',
  className: 'Lớp',
  grade: 'Xếp loại',
  gradeLabel: 'Giỏi',
  finalScore: 'Điểm tổng kết',
  issuedAt: 'Ngày cấp',
  issuedAtLabel: '10/12/2026',
  certificateNo: 'Số hiệu chứng chỉ',
  verificationCode: 'Mã xác thực',
  revoked: 'Đã thu hồi',
  revokeReason: 'Lý do thu hồi',
};

const issued = {
  id: 'cert-1',
  studentId: 's1',
  studentName: 'Nguyễn Văn An',
  studentCode: 'HV001',
  classId: 'c1',
  className: 'Kids A2-01',
  courseId: 'course-1',
  courseName: 'Kids English A2',
  certificateNo: 'CERT-2026-0001',
  verificationCode: 'EC-VERIFY-1234',
  status: 'Issued',
  issuedAt: '2026-12-10T00:00:00Z',
  finalScore: 8.7,
  grade: 'Good',
  cefrLevel: 'A2',
  attendancePercent: 92,
  homeworkPercent: 0.85,
  examPercent: 88,
  masteryPercent: 0.8,
  revokeReason: null,
  note: '',
};

describe('parseCertificates (GET parent/certificates)', () => {
  it('đọc đầy đủ contract B10, phần trăm 0–1 và 0–100 đều về 0–100', () => {
    const [cert] = parseCertificates({ items: [issued] });
    expect(cert).toMatchObject({
      id: 'cert-1',
      studentName: 'Nguyễn Văn An',
      studentCode: 'HV001',
      className: 'Kids A2-01',
      courseName: 'Kids English A2',
      certificateNo: 'CERT-2026-0001',
      verificationCode: 'EC-VERIFY-1234',
      status: 'Issued',
      finalScore: 8.7,
      grade: 'Good',
      cefrLevel: 'A2',
      attendancePercent: 92,
      homeworkPercent: 85,
      examPercent: 88,
      masteryPercent: 80,
    });
  });

  it('chứng chỉ còn hiệu lực xếp trước đã thu hồi, mới cấp xếp trước', () => {
    const certs = parseCertificates({
      items: [
        { ...issued, id: 'revoked', status: 'revoked', issuedAt: '2026-12-11T00:00:00Z' },
        { ...issued, id: 'old', issuedAt: '2026-06-01T00:00:00Z' },
        issued,
      ],
    });
    expect(certs.map((c) => c.id)).toEqual(['cert-1', 'old', 'revoked']);
    expect(certs[2].status).toBe('Revoked');
  });

  it('field thiếu → null/rỗng, bản ghi rỗng bị loại, grade lạ giữ nguyên', () => {
    const certs = parseCertificates({
      items: [{}, { id: 'x', grade: 'Distinction', finalScore: null, attendancePercent: null }],
    });
    expect(certs).toHaveLength(1);
    expect(certs[0]).toMatchObject({
      grade: 'Distinction',
      finalScore: null,
      attendancePercent: null,
      verificationCode: '',
    });
    expect(parseCertificates(null)).toEqual([]);
    expect(parseCertificates({})).toEqual([]);
  });

  it('mergeCertificates khử trùng theo id/số hiệu, ưu tiên bản đầu', () => {
    const primary = parseCertificates({ items: [issued] });
    const fallback = parseCertificates({
      items: [
        { ...issued, courseName: 'Bản dự phòng' },
        { ...issued, id: 'cert-2', certificateNo: 'CERT-2026-0002' },
      ],
    });
    const merged = mergeCertificates(primary, fallback);
    expect(merged.map((c) => c.id)).toEqual(['cert-1', 'cert-2']);
    expect(merged[0].courseName).toBe('Kids English A2');
  });
});

describe('parseTranscript (GET parent/transcript)', () => {
  const transcript = {
    studentId: 's1',
    studentName: 'Nguyễn Văn An',
    studentCode: 'HV001',
    cefrLevel: 'A2',
    classes: [
      {
        classId: 'c1',
        className: 'Kids A2-01',
        courseId: 'course-1',
        courseName: 'Kids English A2',
        courseCefrLevel: 'A2',
        status: 'Completed',
        enrolledAt: '2026-09-01T00:00:00Z',
        attendancePercent: 92,
        homeworkPercent: 85,
        examPercent: 88,
        masteryPercent: 80,
        finalScore: 8.7,
        grade: 'Good',
      },
    ],
    exams: [
      {
        examId: 'e1',
        title: 'Midterm A2',
        type: 'Midterm',
        score: 42,
        maxScore: 50,
        percent: 84,
        cefrResult: 'A2',
        submittedAt: '2026-11-01T00:00:00Z',
      },
      {
        examId: 'e2',
        title: 'Final A2',
        type: 'Final',
        score: 45,
        maxScore: 50,
        cefrResult: 'A2',
        submittedAt: '2026-12-05T00:00:00Z',
      },
    ],
    masteryBySkill: [
      { skill: 'Listening', topic: 'Daily life', cefrLevel: 'A2', score: 0.82 },
      { skill: 'Speaking', topic: '', cefrLevel: 'A2', score: 76 },
    ],
    certificates: [issued],
  };

  it('đọc lớp/bài thi/mastery/chứng chỉ, bài thi mới nhất trước', () => {
    const parsed = parseTranscript(transcript);
    expect(parsed).toMatchObject({
      studentId: 's1',
      studentName: 'Nguyễn Văn An',
      cefrLevel: 'A2',
    });
    expect(parsed?.classes[0]).toMatchObject({ className: 'Kids A2-01', finalScore: 8.7 });
    expect(parsed?.exams.map((e) => e.examId)).toEqual(['e2', 'e1']);
    // Thiếu percent thì suy từ score/maxScore.
    expect(parsed?.exams[0].percent).toBe(90);
    expect(parsed?.masteryBySkill.map((m) => m.scorePercent)).toEqual([82, 76]);
    expect(parsed?.certificates[0].certificateNo).toBe('CERT-2026-0001');
    expect(transcriptHasContent(parsed)).toBe(true);
  });

  it('dữ liệu rỗng/không hợp lệ → null và không có nội dung', () => {
    expect(parseTranscript(null)).toBeNull();
    expect(parseTranscript({})).toBeNull();
    expect(transcriptHasContent(null)).toBe(false);
    expect(transcriptHasContent(parseTranscript({ studentId: 's1', studentName: 'An' }))).toBe(
      false,
    );
  });
});

describe('buildCertificateShareText', () => {
  it('shareText tiếng Việt kèm số hiệu + mã xác thực', () => {
    const [cert] = parseCertificates({ items: [issued] });
    const text = buildCertificateShareText(cert, labels);
    expect(text).toContain('Chứng chỉ hoàn thành khóa học');
    expect(text).toContain('Học viên: Nguyễn Văn An (HV001)');
    expect(text).toContain('Khóa học: Kids English A2 · A2');
    expect(text).toContain('Xếp loại: Giỏi');
    expect(text).toContain('Điểm tổng kết: 8.7');
    expect(text).toContain('Số hiệu chứng chỉ: CERT-2026-0001');
    expect(text).toContain('Mã xác thực: EC-VERIFY-1234');
    expect(text).not.toContain('Đã thu hồi');
  });

  it('chứng chỉ đã thu hồi ghi rõ trạng thái + lý do khi chia sẻ', () => {
    const [cert] = parseCertificates({
      items: [{ ...issued, status: 'Revoked', revokeReason: 'Cấp nhầm lớp' }],
    });
    const text = buildCertificateShareText(cert, labels);
    expect(text).toContain('Đã thu hồi — Lý do thu hồi: Cấp nhầm lớp');
    expect(text).toContain('Mã xác thực: EC-VERIFY-1234');
  });
});
