#!/usr/bin/env node
/**
 * E2E flow kinh doanh khép kín English Center (B18) — chạy trong QA, Node >= 20,
 * chỉ dùng fetch built-in, không dependency, không secret hardcode.
 *
 * Flow: login OpenIddict (admin/student/parent) -> CRM lead -> ghi liên hệ ->
 * lịch hẹn học thử -> chuyển đổi thành học viên -> placement -> xếp lớp seed ->
 * điểm danh 1 buổi -> hóa đơn học phí -> VietQR (SKIP rõ lý do nếu chưa cấu
 * hình ngân hàng) -> ghi/xác nhận payment -> biên lai + bản in -> portal học
 * viên/phụ huynh (chỉ thấy dữ liệu của mình/con mình) -> ứng viên tái đăng ký
 * + hóa đơn gia hạn idempotent -> mua membership.
 *
 * Contract lấy từ code thật trong repo:
 * - Token: POST {EC_BASE_URL}/connect/token, grant_type=password,
 *   client_id mặc định "vue-admin-client" (client duy nhất được seed grant
 *   password — OpenIddictDataSeederContributor; client học viên
 *   english-center-student-web/mobile chỉ authorization_code + PKCE),
 *   client_secret đọc từ env EC_CLIENT_SECRET (confidential client).
 * - API: {EC_BASE_URL}/api/english-center/* (camelCase), response bọc
 *   envelope {code:"0", message, result}; lỗi nghiệp vụ BusinessException
 *   thường về HTTP 200 kèm envelope code != "0" (vd
 *   "EnglishCenter:VietQrNotConfigured") hoặc dạng ABP
 *   {error:{code,message,details}} — script kiểm tra cả hai, không chỉ status.
 *
 * Dữ liệu tạo mới có hậu tố duy nhất theo timestamp (SĐT/mã/note), không xóa
 * dữ liệu, chạy lại nhiều lần không trùng. Cần seed demo chuẩn (lớp/buổi/gói
 * học phí + user student/parent đã liên kết hồ sơ) — thiếu thì FAIL/SKIP rõ.
 *
 * Cách chạy: node e2e-business-flow.mjs --help
 */
import process from 'node:process';

const HELP = `E2E flow kinh doanh English Center (B18)

Cách chạy:
  EC_ADMIN_USER=<user> EC_ADMIN_PASSWORD=<pass> \\
  EC_STUDENT_USER=<user> EC_STUDENT_PASSWORD=<pass> \\
  EC_PARENT_USER=<user> EC_PARENT_PASSWORD=<pass> \\
  EC_CLIENT_SECRET=<secret cua client vue-admin-client> \\
  node docs/english-center/scripts/e2e-business-flow.mjs

Biến môi trường:
  EC_BASE_URL         Mặc định http://localhost:30000 (authority OpenIddict + API)
  EC_ADMIN_USER       Bắt buộc. User staff có quyền EnglishCenter.* (vd admin/CenterAdmin)
  EC_ADMIN_PASSWORD   Bắt buộc
  EC_STUDENT_USER     Bắt buộc. User role Student đã liên kết StudentProfile (seed: student1)
  EC_STUDENT_PASSWORD Bắt buộc
  EC_PARENT_USER      Bắt buộc. User role Parent đã liên kết con (seed: parent1)
  EC_PARENT_PASSWORD  Bắt buộc
  EC_CLIENT_SECRET    Bắt buộc. Secret của OpenIddict client password-grant
                      (OpenIddict:Applications:VueAdmin:ClientSecret phía server)
  EC_CLIENT_ID        Mặc định vue-admin-client
  EC_SCOPE            Mặc định "openid profile email roles phone address offline_access lingyun-abp-application"
  EC_TIMEOUT_MS       Timeout mỗi request, mặc định 30000

Thiếu biến bắt buộc -> in rõ biến thiếu và exit 2.
Kết quả từng bước PASS/FAIL/SKIP + tổng kết; exit 1 nếu có FAIL, 0 nếu không.
VietQR chưa cấu hình ngân hàng (EnglishCenter:VietQrNotConfigured) -> SKIP bước
VietQR và thu tiền mặt thay thế, không fail giả.
`;

// ---------------------------------------------------------------- cấu hình
const BASE_URL = (process.env.EC_BASE_URL || 'http://localhost:30000').replace(/\/+$/, '');
const CLIENT_ID = process.env.EC_CLIENT_ID || 'vue-admin-client';
const SCOPE =
  process.env.EC_SCOPE ||
  'openid profile email roles phone address offline_access lingyun-abp-application';
const TIMEOUT_MS = Number(process.env.EC_TIMEOUT_MS || 30000);

const REQUIRED_ENV = [
  'EC_ADMIN_USER',
  'EC_ADMIN_PASSWORD',
  'EC_STUDENT_USER',
  'EC_STUDENT_PASSWORD',
  'EC_PARENT_USER',
  'EC_PARENT_PASSWORD',
  'EC_CLIENT_SECRET',
];

// ---------------------------------------------------------------- tiện ích
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
// SĐT VN 10 số duy nhất theo thời gian (chống trùng lead DuplicateLeadPhone).
const uniquePhone = `09${String(Date.now() % 1_000_000).padStart(6, '0')}${String(
  Math.floor(Math.random() * 100),
).padStart(2, '0')}`;

class ApiError extends Error {
  constructor(message, { status = 0, code, details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assert: ${message}`);
}

function assertEqual(actual, expected, label) {
  assert(
    actual === expected,
    `${label}: kỳ vọng ${JSON.stringify(expected)}, nhận ${JSON.stringify(actual)}`,
  );
}

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ENVELOPE_KEYS = new Set(['code', 'message', 'details', 'result']);

/** Gỡ envelope {code,message,details,result}; ném ApiError nếu code != "0". */
function unwrap(status, payload) {
  if (isRecord(payload) && isRecord(payload.error)) {
    const e = payload.error;
    throw new ApiError(e.message || `Request failed (${status})`, {
      status,
      code: typeof e.code === 'string' ? e.code : undefined,
      details: typeof e.details === 'string' ? e.details : undefined,
    });
  }
  if (
    isRecord(payload) &&
    typeof payload.code === 'string' &&
    Object.keys(payload).every((k) => ENVELOPE_KEYS.has(k))
  ) {
    if (payload.code !== '0') {
      throw new ApiError(payload.message || `Request failed (${status})`, {
        status: /^\d{3}$/.test(payload.code) ? Number(payload.code) : status,
        code: payload.code,
        details: typeof payload.details === 'string' ? payload.details : undefined,
      });
    }
    return payload.result ?? null;
  }
  if (status < 200 || status >= 300) {
    throw new ApiError(
      (isRecord(payload) && payload.message) || `Request failed (${status})`,
      { status },
    );
  }
  return payload;
}

async function request(token, method, path, { body, query } = {}) {
  const url = new URL(`${BASE_URL}/api/english-center/${path.replace(/^\/+/, '')}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'vi',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new ApiError(`Không gọi được ${method} ${url.pathname}: ${err.message}`, { status: 0 });
  }
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  return unwrap(response.status, payload);
}

const get = (token, path, query) => request(token, 'GET', path, { query });
const post = (token, path, body) => request(token, 'POST', path, { body: body ?? {} });

/** items của PagedResultDto/ListResultDto (đã gỡ envelope). */
function itemsOf(result, label) {
  assert(isRecord(result) && Array.isArray(result.items), `${label}: response không có items[]`);
  return result.items;
}

function decodeJwtRoles(accessToken) {
  try {
    const payload = JSON.parse(
      Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'),
    );
    const raw =
      payload.role ??
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
      [];
    return { sub: payload.sub, roles: Array.isArray(raw) ? raw : [raw] };
  } catch {
    return { sub: undefined, roles: [] };
  }
}

async function login(username, password) {
  const form = new URLSearchParams({
    grant_type: 'password',
    client_id: CLIENT_ID,
    client_secret: process.env.EC_CLIENT_SECRET,
    username,
    password,
    scope: SCOPE,
  });
  let response;
  try {
    response = await fetch(`${BASE_URL}/connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form.toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new ApiError(`Không gọi được POST /connect/token: ${err.message}`, { status: 0 });
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.access_token) {
    const code = payload?.error;
    const desc = payload?.error_description;
    throw new ApiError(
      `Đăng nhập thất bại cho user "${username}" (HTTP ${response.status})` +
        (code ? `: ${code}` : '') +
        (desc ? ` — ${desc}` : ''),
      { status: response.status, code },
    );
  }
  assertEqual((payload.token_type || '').toLowerCase(), 'bearer', 'token_type');
  return { accessToken: payload.access_token, ...decodeJwtRoles(payload.access_token) };
}

// ---------------------------------------------------------------- runner
const results = [];
const ctx = {};

async function step(name, requires, fn) {
  const missing = requires.filter((k) => ctx[k] === undefined || ctx[k] === null);
  if (missing.length > 0) {
    results.push({ name, status: 'SKIP', detail: `thiếu tiền điều kiện: ${missing.join(', ')} (bước trước FAIL/SKIP)` });
    console.log(`SKIP  ${name} — thiếu tiền điều kiện: ${missing.join(', ')}`);
    return;
  }
  try {
    const out = await fn();
    if (isRecord(out) && out.skip) {
      results.push({ name, status: 'SKIP', detail: out.skip });
      console.log(`SKIP  ${name} — ${out.skip}`);
    } else {
      const detail = typeof out === 'string' ? out : '';
      results.push({ name, status: 'PASS', detail });
      console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
    }
  } catch (err) {
    const detail =
      err instanceof ApiError
        ? `${err.message}${err.code ? ` [code=${err.code}]` : ''}${err.details ? ` (${err.details})` : ''}`
        : err.message;
    results.push({ name, status: 'FAIL', detail });
    console.log(`FAIL  ${name} — ${detail}`);
  }
}

const STAFF_ROLES = ['CenterAdmin', 'BranchManager', 'AcademicStaff', 'Consultant', 'Accountant', 'Teacher', 'admin'];
const isStaff = (roles) => roles.some((r) => STAFF_ROLES.includes(r));

// ---------------------------------------------------------------- flow
async function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  const missingEnv = REQUIRED_ENV.filter((k) => !process.env[k]);
  if (missingEnv.length > 0) {
    console.error(`Thiếu biến môi trường bắt buộc: ${missingEnv.join(', ')}`);
    console.error('Chạy với --help để xem hướng dẫn.');
    return 2;
  }

  console.log(`E2E English Center B18 — base=${BASE_URL} client=${CLIENT_ID} suffix=${suffix} phone=${uniquePhone}`);

  await step('login admin (OpenIddict password grant)', [], async () => {
    ctx.admin = await login(process.env.EC_ADMIN_USER, process.env.EC_ADMIN_PASSWORD);
    return `user=${process.env.EC_ADMIN_USER} roles=[${ctx.admin.roles.join(',')}]`;
  });
  await step('login student (OpenIddict password grant)', [], async () => {
    ctx.studentAuth = await login(process.env.EC_STUDENT_USER, process.env.EC_STUDENT_PASSWORD);
    return `user=${process.env.EC_STUDENT_USER} roles=[${ctx.studentAuth.roles.join(',')}]`;
  });
  await step('login parent (OpenIddict password grant)', [], async () => {
    ctx.parentAuth = await login(process.env.EC_PARENT_USER, process.env.EC_PARENT_PASSWORD);
    return `user=${process.env.EC_PARENT_USER} roles=[${ctx.parentAuth.roles.join(',')}]`;
  });

  // Chọn dữ liệu seed chuẩn: lớp Active còn chỗ + buổi học + gói học phí.
  await step('chọn dữ liệu seed (lớp/buổi/gói học phí)', ['admin'], async () => {
    const t = ctx.admin.accessToken;
    const classes = itemsOf(await get(t, 'classes', { maxResultCount: 200 }), 'classes');
    const today = new Date().toISOString().slice(0, 10);
    const candidates = classes
      .filter((c) => c.status === 'Active' && (!c.maxStudents || (c.studentCount ?? 0) < c.maxStudents))
      .sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)));
    assert(candidates.length > 0, 'không có lớp Active còn chỗ (cần seed demo: EnglishCenter:SeedDemoData=true)');
    // Ưu tiên lớp chưa kết thúc; không có thì lấy lớp Active còn chỗ bất kỳ.
    ctx.cls = candidates.find((c) => String(c.endDate).slice(0, 10) >= today) ?? candidates[0];

    let sessions = itemsOf(
      await get(t, 'sessions', { classId: ctx.cls.id, maxResultCount: 500 }),
      'sessions',
    ).filter((s) => s.status !== 'Cancelled');
    if (sessions.length === 0) {
      await post(t, 'sessions/generate', { classId: ctx.cls.id });
      sessions = itemsOf(
        await get(t, 'sessions', { classId: ctx.cls.id, maxResultCount: 500 }),
        'sessions (sau generate)',
      ).filter((s) => s.status !== 'Cancelled');
    }
    assert(sessions.length > 0, `lớp ${ctx.cls.code} không có buổi học nào`);
    const past = sessions
      .filter((s) => String(s.date).slice(0, 10) <= today)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const future = sessions
      .filter((s) => String(s.date).slice(0, 10) > today)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    ctx.session = past[0] ?? future[0];

    const packages = itemsOf(await get(t, 'tuition-packages', { maxResultCount: 200 }), 'tuition-packages')
      .filter((p) => p.isActive && p.price > 0);
    ctx.pkg =
      packages.find((p) => p.courseId === ctx.cls.courseId) ?? packages[0] ?? null;
    ctx.amount = ctx.pkg ? ctx.pkg.price : 1_500_000;
    return `class=${ctx.cls.code} session=${String(ctx.session.date).slice(0, 10)} package=${ctx.pkg ? `${ctx.pkg.code} (${ctx.pkg.sessionCount} buổi)` : 'không có, dùng amount mặc định'} amount=${ctx.amount}`;
  });

  await step('CRM: kiểm tra trùng SĐT + tạo lead mới', ['admin', 'cls'], async () => {
    const t = ctx.admin.accessToken;
    const dup = await get(t, 'leads/check-duplicate', { phone: uniquePhone });
    assertEqual(dup.isDuplicate, false, 'check-duplicate.isDuplicate');
    ctx.lead = await post(t, 'leads', {
      fullName: `E2E Lead ${suffix}`,
      phone: uniquePhone,
      email: `e2e-${suffix.toLowerCase()}@example.local`,
      source: 'Website',
      stage: 'New',
      branchId: ctx.cls.branchId,
      courseId: ctx.cls.courseId,
      note: `E2E B18 ${suffix}`,
    });
    assert(ctx.lead.id, 'lead.id rỗng');
    assertEqual(ctx.lead.stage, 'New', 'lead.stage');
    assertEqual(ctx.lead.phone, uniquePhone, 'lead.phone');
    assert(ctx.lead.slaStatus, 'lead.slaStatus rỗng (SLA 4h B5)');
    return `leadId=${ctx.lead.id} slaStatus=${ctx.lead.slaStatus}`;
  });

  await step('CRM: ghi liên hệ + chuyển stage Trial', ['admin', 'lead'], async () => {
    const t = ctx.admin.accessToken;
    const contacted = await post(t, `leads/${ctx.lead.id}/log-contact`, {
      channel: 'Phone',
      note: `E2E gọi tư vấn ${suffix}`,
    });
    assertEqual(contacted.stage, 'Contacted', 'stage sau log-contact');
    assert(contacted.contactAttempts >= 1, 'contactAttempts < 1');
    assert(contacted.firstContactedAt, 'firstContactedAt rỗng');
    const moved = await post(t, `leads/${ctx.lead.id}/move-stage`, {
      stage: 'Trial',
      note: `E2E hẹn học thử ${suffix}`,
    });
    assertEqual(moved.stage, 'Trial', 'stage sau move-stage');
    return `contactAttempts=${contacted.contactAttempts}`;
  });

  await step('lịch hẹn học thử (appointment Trial)', ['admin', 'lead'], async () => {
    const scheduledAt = new Date(Date.now() + 24 * 3600 * 1000 + (Date.now() % 3600) * 1000);
    ctx.appointment = await post(ctx.admin.accessToken, 'appointments', {
      leadId: ctx.lead.id,
      fullName: ctx.lead.fullName,
      phone: uniquePhone,
      branchId: ctx.cls.branchId,
      type: 'Trial',
      scheduledAt: scheduledAt.toISOString(),
      durationMinutes: 45,
      status: 'Scheduled',
      resultNote: `E2E B18 ${suffix}`,
    });
    assert(ctx.appointment.id, 'appointment.id rỗng');
    assertEqual(ctx.appointment.leadId, ctx.lead.id, 'appointment.leadId');
    assertEqual(ctx.appointment.status, 'Scheduled', 'appointment.status');
    return `appointmentId=${ctx.appointment.id} at=${scheduledAt.toISOString()}`;
  });

  await step('chuyển đổi appointment -> học viên, lead -> Enrolled', ['admin', 'appointment'], async () => {
    const t = ctx.admin.accessToken;
    ctx.student = await post(t, `appointments/${ctx.appointment.id}/convert-to-student`, {
      code: `HV-E2E-${suffix}`,
      cefrLevel: 'A1',
      branchId: ctx.cls.branchId,
    });
    assert(ctx.student.id, 'student.id rỗng');
    assertEqual(ctx.student.code, `HV-E2E-${suffix}`, 'student.code');
    assertEqual(ctx.student.status, 'Trial', 'student.status sau convert');
    const lead = await get(t, `leads/${ctx.lead.id}`);
    assertEqual(lead.stage, 'Enrolled', 'lead.stage sau convert');
    assertEqual(lead.convertedStudentId, ctx.student.id, 'lead.convertedStudentId');
    return `studentId=${ctx.student.id} code=${ctx.student.code}`;
  });

  await step('placement test cho học viên mới', ['admin', 'student'], async () => {
    const t = ctx.admin.accessToken;
    let current = await post(t, 'placement/start', { studentId: ctx.student.id });
    assert(current.attemptId, 'placement.attemptId rỗng');
    if (current.finished && !current.question && (current.answeredCount ?? 0) === 0) {
      return { skip: 'không có câu hỏi placement Approved trong ngân hàng (cần seed câu hỏi)' };
    }
    let guard = 0;
    while (!current.finished && current.question && guard < 12) {
      guard += 1;
      let answer = 'A';
      try {
        const options = JSON.parse(current.question.optionsJson || '[]');
        const first = Array.isArray(options) ? options[0] : null;
        if (typeof first === 'string') answer = first;
        else if (isRecord(first)) answer = String(first.value ?? first.text ?? first.label ?? first.key ?? first.id ?? 'A');
      } catch {
        /* optionsJson không phải JSON mảng: trả lời mặc định */
      }
      current = await post(t, `placement/${current.attemptId}/answer`, {
        questionId: current.question.id,
        answer,
      });
    }
    const result = await get(t, `placement/${current.attemptId}/result`);
    assertEqual(result.attemptId, current.attemptId, 'placement result.attemptId');
    assert(result.answeredCount >= 1, 'placement answeredCount < 1');
    return `attemptId=${result.attemptId} answered=${result.answeredCount} finished=${result.finished} level=${result.cefrResult ?? result.currentLevel}`;
  });

  await step('xếp lớp (enroll vào lớp seed)', ['admin', 'student', 'cls'], async () => {
    const t = ctx.admin.accessToken;
    ctx.enrollment = await post(t, `classes/${ctx.cls.id}/students`, { studentId: ctx.student.id });
    assertEqual(ctx.enrollment.classId, ctx.cls.id, 'enrollment.classId');
    assertEqual(ctx.enrollment.studentId, ctx.student.id, 'enrollment.studentId');
    assertEqual(ctx.enrollment.status, 'Active', 'enrollment.status');
    const roster = itemsOf(await get(t, `classes/${ctx.cls.id}/students`), 'class students');
    assert(roster.some((r) => r.studentId === ctx.student.id), 'học viên không có trong danh sách lớp');
    return `enrollmentId=${ctx.enrollment.id} roster=${roster.length}`;
  });

  await step('điểm danh 1 buổi (Present, trừ buổi)', ['admin', 'student', 'session'], async () => {
    const t = ctx.admin.accessToken;
    const marked = itemsOf(
      await post(t, 'attendance/mark', {
        sessionId: ctx.session.id,
        items: [{ studentId: ctx.student.id, status: 'Present', note: `E2E B18 ${suffix}` }],
      }),
      'attendance/mark',
    );
    assertEqual(marked.length, 1, 'attendance/mark số bản ghi');
    assertEqual(marked[0].status, 'Present', 'attendance.status');
    assertEqual(marked[0].deducted, true, 'attendance.deducted');
    const mine = itemsOf(
      await get(t, `attendance/student/${ctx.student.id}`, { maxResultCount: 100 }),
      'attendance/student',
    );
    assert(mine.some((a) => a.sessionId === ctx.session.id), 'điểm danh không thấy khi tra theo học viên');
    return `attendanceId=${marked[0].id}`;
  });

  await step('tạo hóa đơn học phí', ['admin', 'student', 'cls'], async () => {
    ctx.invoice = await post(ctx.admin.accessToken, 'invoices', {
      code: `INV-E2E-${suffix}`,
      studentId: ctx.student.id,
      branchId: ctx.cls.branchId,
      tuitionPackageId: ctx.pkg?.id ?? null,
      amount: ctx.amount,
      discount: 0,
      paidAmount: 0,
      dueDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      status: 'Unpaid',
      note: `E2E B18 ${suffix}`,
      issuedAt: new Date().toISOString(),
    });
    assert(ctx.invoice.id, 'invoice.id rỗng');
    assertEqual(ctx.invoice.studentId, ctx.student.id, 'invoice.studentId');
    assertEqual(ctx.invoice.status, 'Unpaid', 'invoice.status');
    assertEqual(Number(ctx.invoice.remainingAmount), Number(ctx.amount), 'invoice.remainingAmount');
    return `invoice=${ctx.invoice.code} amount=${ctx.invoice.amount}`;
  });

  await step('VietQR qrPayload (SKIP nếu chưa cấu hình ngân hàng)', ['admin', 'invoice'], async () => {
    try {
      ctx.vietqr = await post(ctx.admin.accessToken, 'payments/vietqr', {
        invoiceId: ctx.invoice.id,
        studentId: ctx.student.id,
        branchId: ctx.cls.branchId,
        amount: ctx.amount,
        description: `EC E2E ${suffix}`,
      });
    } catch (err) {
      if (err instanceof ApiError && String(err.code || '').includes('VietQrNotConfigured')) {
        return {
          skip: 'VietQR chưa cấu hình ngân hàng (EnglishCenter:VietQrNotConfigured) — bước payment sẽ thu tiền mặt thay thế',
        };
      }
      throw err;
    }
    assert(ctx.vietqr.paymentId, 'vietqr.paymentId rỗng');
    assert(typeof ctx.vietqr.qrPayload === 'string' && ctx.vietqr.qrPayload.length > 20, 'qrPayload rỗng/ngắn');
    assert(ctx.vietqr.qrPayload.startsWith('000201'), 'qrPayload không bắt đầu bằng 000201 (EMVCo)');
    assertEqual(Number(ctx.vietqr.amount), Number(ctx.amount), 'vietqr.amount');
    assertEqual(ctx.vietqr.status, 'Pending', 'vietqr.status');
    return `paymentId=${ctx.vietqr.paymentId} bankBin=${ctx.vietqr.bankBin} transferContent="${ctx.vietqr.transferContent}"`;
  });

  await step('ghi payment (confirm VietQR hoặc thu tiền mặt)', ['admin', 'invoice'], async () => {
    const t = ctx.admin.accessToken;
    if (ctx.vietqr?.paymentId) {
      ctx.payment = await post(t, `payments/${ctx.vietqr.paymentId}/confirm`, {
        transactionRef: `E2E-${suffix}`,
        note: `E2E đối soát VietQR ${suffix}`,
      });
    } else {
      ctx.payment = await post(t, `invoices/${ctx.invoice.id}/pay`, {
        amount: ctx.amount,
        method: 'Cash',
        transactionRef: `E2E-${suffix}`,
        note: `E2E thu tiền mặt ${suffix}`,
      });
    }
    assert(ctx.payment.id, 'payment.id rỗng');
    assertEqual(ctx.payment.invoiceId, ctx.invoice.id, 'payment.invoiceId');
    assertEqual(Number(ctx.payment.amount), Number(ctx.amount), 'payment.amount');
    assertEqual(ctx.payment.status, 'Confirmed', 'payment.status');
    assert(ctx.payment.paidAt, 'payment.paidAt rỗng');
    return `payment=${ctx.payment.code} method=${ctx.payment.method}`;
  });

  await step('hóa đơn Paid + học viên Active/cộng buổi gói', ['admin', 'invoice', 'payment'], async () => {
    const t = ctx.admin.accessToken;
    const invoice = await get(t, `invoices/${ctx.invoice.id}`);
    assertEqual(invoice.status, 'Paid', 'invoice.status sau payment');
    assertEqual(Number(invoice.paidAmount), Number(ctx.amount), 'invoice.paidAmount');
    assertEqual(Number(invoice.remainingAmount), 0, 'invoice.remainingAmount sau payment');
    const student = await get(t, `students/${ctx.student.id}`);
    if (ctx.pkg) {
      assertEqual(student.status, 'Active', 'student.status sau khi đóng gói (Trial -> Active)');
      assert(
        student.remainingSessions >= ctx.pkg.sessionCount,
        `remainingSessions=${student.remainingSessions} < sessionCount gói=${ctx.pkg.sessionCount}`,
      );
      return `remainingSessions=${student.remainingSessions}/${student.totalSessions}`;
    }
    return 'không có gói học phí, bỏ qua assert cộng buổi';
  });

  await step('biên lai tự sinh + bản in biên lai', ['admin', 'student', 'payment'], async () => {
    const t = ctx.admin.accessToken;
    const receipts = itemsOf(
      await get(t, 'receipts', { studentId: ctx.student.id, maxResultCount: 100 }),
      'receipts',
    );
    ctx.receipt = receipts.find((r) => r.paymentId === ctx.payment.id);
    assert(ctx.receipt, 'không tìm thấy biên lai cho payment vừa xác nhận');
    assertEqual(Number(ctx.receipt.amount), Number(ctx.amount), 'receipt.amount');
    const doc = await get(t, `receipts/${ctx.receipt.id}/document`);
    assertEqual(doc.receiptCode, ctx.receipt.code, 'document.receiptCode');
    assertEqual(Number(doc.amount), Number(ctx.amount), 'document.amount');
    assert(doc.amountInWords && doc.amountInWords.length > 3, 'document.amountInWords rỗng');
    assertEqual(doc.invoiceCode, ctx.invoice.code, 'document.invoiceCode');
    assertEqual(doc.paymentCode, ctx.payment.code, 'document.paymentCode');
    return `receipt=${doc.receiptCode} amountInWords="${doc.amountInWords}"`;
  });

  await step('portal học viên: dashboard của mình + không thấy hóa đơn người khác', ['studentAuth', 'invoice'], async () => {
    const t = ctx.studentAuth.accessToken;
    const dash = await get(t, 'dashboard/student');
    assert(dash.myStudent?.id, 'dashboard/student.myStudent rỗng (user chưa liên kết StudentProfile?)');
    for (const inv of dash.outstandingInvoices ?? []) {
      assertEqual(inv.studentId, dash.myStudent.id, 'outstandingInvoices chứa hóa đơn của học viên khác');
    }
    if (isStaff(ctx.studentAuth.roles) || !ctx.studentAuth.roles.includes('Student')) {
      return `myStudent=${dash.myStudent.code}; SKIP assert cách ly vì roles=[${ctx.studentAuth.roles.join(',')}] không phải Student thuần`;
    }
    const others = itemsOf(
      await get(t, 'invoices', { studentId: ctx.student.id, maxResultCount: 100 }),
      'invoices (student token)',
    );
    assert(
      !others.some((i) => i.id === ctx.invoice.id),
      'học viên seed nhìn thấy hóa đơn của học viên E2E (lộ dữ liệu)',
    );
    return `myStudent=${dash.myStudent.code} remainingSessions=${dash.myStudent.remainingSessions}`;
  });

  await step('portal phụ huynh: chỉ thấy con mình', ['parentAuth', 'student'], async () => {
    const t = ctx.parentAuth.accessToken;
    const children = itemsOf(await get(t, 'parent/children'), 'parent/children');
    if (children.length === 0) {
      return { skip: 'phụ huynh chưa liên kết học viên nào (kiểm tra seed parent1/StudentParent hoặc EC_PARENT_USER)' };
    }
    const childIds = new Set(children.map((c) => c.id));
    const reports = itemsOf(await get(t, 'parent/reports'), 'parent/reports');
    assert(reports.length > 0, 'parent/reports rỗng dù có con liên kết');
    for (const report of reports) {
      assert(childIds.has(report.student?.id), `báo cáo chứa học viên không phải con: ${report.student?.id}`);
    }
    let isolation = '';
    if (!isStaff(ctx.parentAuth.roles) && ctx.parentAuth.roles.includes('Parent')) {
      let leaked = false;
      try {
        await get(t, `students/${ctx.student.id}`);
        leaked = true;
      } catch {
        leaked = false; // 404/EntityNotFound là đúng kỳ vọng cách ly
      }
      assert(!leaked, 'phụ huynh đọc được hồ sơ học viên E2E không phải con mình (lộ dữ liệu)');
      isolation = '; cách ly hồ sơ ngoài con OK';
    }
    return `children=${children.length} reports=${reports.length}${isolation}`;
  });

  await step('ứng viên tái đăng ký + hóa đơn gia hạn idempotent', ['admin', 'student', 'enrollment'], async () => {
    const t = ctx.admin.accessToken;
    const candidates = itemsOf(
      await get(t, 'renewals/candidates', { withinDays: 365 }),
      'renewals/candidates',
    );
    const mine = candidates.find(
      (c) => c.studentId === ctx.student.id && c.sourceType === 'class',
    );
    assert(mine, 'học viên E2E không xuất hiện trong ứng viên tái đăng ký (remainingSessions<=3 hoặc lớp sắp kết thúc)');
    const body = {
      amount: mine.suggestedAmount > 0 ? mine.suggestedAmount : ctx.amount,
      dueDays: 7,
      note: `E2E gia hạn ${suffix}`,
    };
    const first = await post(t, `renewals/class/${mine.id}/invoice`, body);
    assert(first.invoice?.id, 'renewal invoice.id rỗng');
    assertEqual(first.invoice.studentId, ctx.student.id, 'renewal invoice.studentId');
    assertEqual(first.created, true, 'renewal invoice.created lần đầu');
    const second = await post(t, `renewals/class/${mine.id}/invoice`, body);
    assertEqual(second.created, false, 'renewal invoice.created lần hai (idempotent)');
    assertEqual(second.invoice.id, first.invoice.id, 'renewal invoice id lần hai');
    return `candidate bucket=${mine.bucket} renewalInvoice=${first.invoice.code} amount=${first.invoice.amount}`;
  });

  await step('mua membership (thu trực tiếp, kích hoạt ngay)', ['admin', 'student'], async () => {
    const result = await post(ctx.admin.accessToken, 'memberships/purchase', {
      studentId: ctx.student.id,
      planName: `E2E Membership ${suffix}`,
      type: 'Individual',
      price: 99000,
      durationDays: 30,
      method: 'Cash',
      memberStudentIds: [ctx.student.id],
    });
    assert(result.membership?.id, 'membership.id rỗng');
    assertEqual(result.membership.studentId, ctx.student.id, 'membership.studentId');
    assertEqual(result.membership.status, 'Active', 'membership.status sau thanh toán');
    assert(result.invoice?.id, 'membership invoice.id rỗng');
    assert(result.payment?.id, 'membership payment.id rỗng');
    assertEqual(result.payment.status, 'Confirmed', 'membership payment.status');
    return `membership=${result.membership.planName} invoice=${result.invoice.code}`;
  });

  const pass = results.filter((r) => r.status === 'PASS').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  const skip = results.filter((r) => r.status === 'SKIP').length;
  console.log(`\nTổng kết: ${pass} PASS, ${fail} FAIL, ${skip} SKIP / ${results.length} bước (suffix=${suffix})`);
  if (fail > 0) {
    console.log('Các bước FAIL:');
    for (const r of results.filter((x) => x.status === 'FAIL')) console.log(`  - ${r.name}: ${r.detail}`);
  }
  return fail > 0 ? 1 : 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(`Lỗi không mong đợi: ${err.stack || err.message}`);
    process.exit(1);
  });
