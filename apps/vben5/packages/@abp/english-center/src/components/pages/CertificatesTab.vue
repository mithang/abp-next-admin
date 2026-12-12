<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Chứng chỉ hoàn thành khóa + bảng điểm (B10) — tab trong trang Báo cáo hiện có.
 * Contract: certificates (GET paged), certificates/candidates?classId,
 * certificates/issue, certificates/{id}/revoke, certificates/verify/{code}.
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Input, Modal, Row, Select,
  Space, Spin, Statistic, Table, Tag, Textarea, message,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcCertificate, EcCertificateCandidate, EcCertificateVerify } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

/* ---------- helpers ---------- */
const GRADE_META: Record<string, { color: string; vi: string; en: string }> = {
  Excellent: { color: 'gold', vi: 'Xuất sắc', en: 'Excellent' },
  Good: { color: 'green', vi: 'Giỏi', en: 'Good' },
  Fair: { color: 'blue', vi: 'Khá', en: 'Fair' },
  Pass: { color: 'default', vi: 'Đạt', en: 'Pass' },
};
const gradeLabel = (v?: string) =>
  GRADE_META[v ?? ''] ? tx(GRADE_META[v ?? '']!.vi, GRADE_META[v ?? '']!.en) : v || '—';
const STATUS_META: Record<string, { color: string; vi: string; en: string }> = {
  Issued: { color: 'green', vi: 'Đã cấp', en: 'Issued' },
  Revoked: { color: 'red', vi: 'Đã thu hồi', en: 'Revoked' },
};
const statusLabel = (v?: string) =>
  STATUS_META[v ?? ''] ? tx(STATUS_META[v ?? '']!.vi, STATUS_META[v ?? '']!.en) : v || '—';
/** Phần trăm backend có thể là 0–100 hoặc 0–1 (cùng cách AtRiskTab). */
function pct(v?: number | null): string {
  if (v === undefined || v === null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v) <= 1 ? Number(v) * 100 : Number(v);
  return `${Math.round(n * 10) / 10}%`;
}
function fmtScore(v?: number | null): string {
  if (v === undefined || v === null || !Number.isFinite(Number(v))) return '—';
  return String(Math.round(Number(v) * 10) / 10);
}
function fmtDate(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'long' });
}
function reasonsOf(c: EcCertificateCandidate): string[] {
  const list = isEn.value ? (c.reasonsEn?.length ? c.reasonsEn : c.reasonsVi)
    : (c.reasonsVi?.length ? c.reasonsVi : c.reasonsEn);
  return list ?? [];
}
async function copyText(text?: string) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  message.success(tx(`Đã sao chép mã xác thực ${text}`, `Verification code ${text} copied`));
}

/* ---------- state ---------- */
const centerName = ref('');
const issuedCount = ref(0);
const revokedCount = ref(0);
const classOptions = ref<{ value: string; label: string }[]>([]);
const classId = ref<string | undefined>(undefined);
const classError = ref('');
const candidates = ref<EcCertificateCandidate[]>([]);
const candidateLoading = ref(false);
const candidateError = ref('');
const certs = ref<EcCertificate[]>([]);
const certTotal = ref(0);
const certLoading = ref(false);
const certError = ref('');
const certSearch = ref('');
const certStatus = ref<string>('');
const certPage = ref(1);
const CERT_PAGE_SIZE = 20;

const eligibleCount = computed(() =>
  candidates.value.filter((c) => c.eligible && !c.existingCertificateId).length);
const kpis = computed(() => [
  { title: tx('Chứng chỉ đã cấp', 'Certificates issued'), value: issuedCount.value, color: '#389e0d' },
  { title: tx('Chứng chỉ đã thu hồi', 'Certificates revoked'), value: revokedCount.value, color: revokedCount.value ? '#cf1322' : undefined },
  { title: tx('Đủ điều kiện cấp (lớp đang chọn)', 'Eligible in selected class'), value: eligibleCount.value, color: '#1677ff' },
]);

async function loadKpis() {
  const [issued, revoked] = await Promise.allSettled([
    api.certificates({ skipCount: 0, maxResultCount: 1, status: 'Issued' }),
    api.certificates({ skipCount: 0, maxResultCount: 1, status: 'Revoked' }),
  ]);
  if (issued.status === 'fulfilled') issuedCount.value = issued.value.totalCount ?? 0;
  if (revoked.status === 'fulfilled') revokedCount.value = revoked.value.totalCount ?? 0;
}
async function loadClasses() {
  try {
    classError.value = '';
    const res = await api.list('classes', { maxResultCount: 200 });
    classOptions.value = res.items.filter((c: any) => c.id).map((c: any) => ({
      value: c.id,
      label: [c.name ?? c.code ?? c.id, c.courseName].filter(Boolean).join(' · '),
    }));
    if (!classId.value && classOptions.value.length) classId.value = classOptions.value[0]!.value;
  } catch (e) {
    classOptions.value = [];
    classError.value = ecErrorMessage(e, tx('Không tải được danh sách lớp', 'Failed to load classes'));
  }
}
async function loadCandidates() {
  if (!classId.value) { candidates.value = []; return; }
  candidateLoading.value = true;
  candidateError.value = '';
  try {
    candidates.value = await api.certificateCandidates(classId.value);
  } catch (e) {
    candidates.value = [];
    candidateError.value = ecErrorMessage(e, tx('Không tải được bảng điểm ứng viên', 'Failed to load candidates'));
  } finally { candidateLoading.value = false; }
}
async function loadCerts() {
  certLoading.value = true;
  certError.value = '';
  try {
    const params: Record<string, any> = {
      skipCount: (certPage.value - 1) * CERT_PAGE_SIZE,
      maxResultCount: CERT_PAGE_SIZE,
    };
    if (certStatus.value) params.status = certStatus.value;
    if (certSearch.value.trim()) params.search = certSearch.value.trim();
    const res = await api.certificates(params);
    certs.value = res.items ?? [];
    certTotal.value = res.totalCount ?? certs.value.length;
  } catch (e) {
    certs.value = []; certTotal.value = 0;
    certError.value = ecErrorMessage(e, tx('Không tải được danh sách chứng chỉ', 'Failed to load certificates'));
  } finally { certLoading.value = false; }
}
async function loadAll() {
  await Promise.all([loadKpis(), loadCerts(), loadCandidates()]);
}
onMounted(async () => {
  // Tên trung tâm trên chứng chỉ: lấy từ cấu hình nếu có, lỗi thì dùng mặc định.
  api.getSettings()
    .then((s: any) => { centerName.value = s?.centerName ?? s?.brandName ?? s?.name ?? ''; })
    .catch(() => { centerName.value = ''; });
  await loadClasses();
  await loadAll();
});
function onClassChange() { loadCandidates(); }
function onCertFilter() { certPage.value = 1; loadCerts(); }
function onCertPageChange(page: number) { certPage.value = page; loadCerts(); }

/* ---------- cấp chứng chỉ (thường / ngoại lệ force) ---------- */
const issueOpen = ref(false);
const issueSaving = ref(false);
const issueTarget = ref<EcCertificateCandidate | null>(null);
const issueNote = ref('');
const issueForce = computed(() => !!issueTarget.value && !issueTarget.value.eligible);
function openIssue(row: EcCertificateCandidate) {
  issueTarget.value = row;
  issueNote.value = '';
  issueOpen.value = true;
}
async function submitIssue() {
  if (!issueTarget.value || !classId.value) return;
  if (issueForce.value && !issueNote.value.trim()) {
    message.warning(tx('Cấp ngoại lệ cần ghi rõ lý do để lưu vết kiểm tra.',
      'An exception issue needs a note for the audit trail.'));
    return;
  }
  issueSaving.value = true;
  try {
    const cert = await api.issueCertificate({
      studentId: issueTarget.value.studentId,
      classId: issueTarget.value.classId ?? classId.value,
      force: issueForce.value,
      note: issueNote.value.trim() || undefined,
    });
    issueOpen.value = false;
    message.success(cert.alreadyExisted
      ? tx(`Học viên đã có chứng chỉ ${cert.certificateNo ?? ''} trước đó, không cấp trùng.`,
        `Student already holds certificate ${cert.certificateNo ?? ''}; no duplicate issued.`)
      : tx(`Đã cấp chứng chỉ ${cert.certificateNo ?? ''} cho ${cert.studentName ?? issueTarget.value.studentName ?? 'học viên'}.`,
        `Certificate ${cert.certificateNo ?? ''} issued to ${cert.studentName ?? issueTarget.value.studentName ?? 'student'}.`));
    await loadAll();
    if (cert.id || cert.certificateNo) openCert(cert);
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { issueSaving.value = false; }
}

/* ---------- thu hồi ---------- */
const revokeOpen = ref(false);
const revokeSaving = ref(false);
const revokeTarget = ref<EcCertificate | null>(null);
const revokeReason = ref('');
function openRevoke(row: EcCertificate) {
  revokeTarget.value = row;
  revokeReason.value = '';
  revokeOpen.value = true;
}
async function submitRevoke() {
  if (!revokeTarget.value) return;
  if (!revokeReason.value.trim()) {
    message.warning(tx('Vui lòng nhập lý do thu hồi.', 'Please enter a revoke reason.'));
    return;
  }
  revokeSaving.value = true;
  try {
    await api.revokeCertificate(revokeTarget.value.id, revokeReason.value.trim());
    message.success(tx(`Đã thu hồi chứng chỉ ${revokeTarget.value.certificateNo ?? ''}. Mã xác thực sẽ báo không còn hiệu lực.`,
      `Certificate ${revokeTarget.value.certificateNo ?? ''} revoked. Its verification code is now invalid.`));
    revokeOpen.value = false;
    await loadAll();
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { revokeSaving.value = false; }
}

/* ---------- kiểm tra mã xác thực ---------- */
const verifyCode = ref('');
const verifyLoading = ref(false);
const verifyResult = ref<EcCertificateVerify | null>(null);
const verifyError = ref('');
async function submitVerify() {
  const code = verifyCode.value.trim();
  if (!code) {
    message.warning(tx('Nhập mã xác thực in trên chứng chỉ để kiểm tra.', 'Enter the verification code printed on the certificate.'));
    return;
  }
  verifyLoading.value = true;
  verifyError.value = '';
  verifyResult.value = null;
  try {
    verifyResult.value = await api.verifyCertificate(code);
  } catch (e) {
    verifyError.value = ecErrorMessage(e, tx('Không kiểm tra được mã này, thử lại sau.', 'Could not verify this code, please retry.'));
  } finally { verifyLoading.value = false; }
}

/* ---------- xem / in chứng chỉ A4 ngang ---------- */
const certOpen = ref(false);
const certPreview = ref<EcCertificate | null>(null);
function openCert(cert: EcCertificate) {
  certPreview.value = cert;
  certOpen.value = true;
}
/** In chỉ vùng chứng chỉ: clone ra body, CSS print ẩn mọi thứ khác (như B4/B7). */
function printCert() {
  const node = document.getElementById('ec-cert-print');
  if (!node) return;
  const clone = node.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  const wrap = document.createElement('div');
  wrap.className = 'ec-cert-print-clone';
  wrap.appendChild(clone);
  document.body.appendChild(wrap);
  document.body.classList.add('ec-printing-cert');
  const cleanup = () => {
    wrap.remove();
    document.body.classList.remove('ec-printing-cert');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1000);
}

/* ---------- columns (gộp cột phụ, tổng bề rộng = scroll.x) ---------- */
const candidateColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 180 },
  { title: tx('Bảng điểm: chuyên cần · bài tập · thi · thành thạo', 'Scores: attendance · homework · exam · mastery'), key: 'scores', width: 300 },
  { title: tx('Điểm cuối / Xếp loại', 'Final score / Grade'), key: 'final', width: 140 },
  { title: tx('Điều kiện cấp', 'Eligibility'), key: 'eligibility', width: 320 },
  { title: t('actions'), key: 'actions', width: 200, fixed: 'right' as const },
]); // tổng 1140
const certColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 180 },
  { title: tx('Khóa / Lớp', 'Course / Class'), key: 'course', width: 220 },
  { title: tx('Số hiệu / Mã xác thực', 'Certificate no. / Verification code'), key: 'certNo', width: 220 },
  { title: tx('Điểm / Xếp loại / CEFR', 'Score / Grade / CEFR'), key: 'result', width: 170 },
  { title: tx('Ngày cấp / Trạng thái', 'Issued / Status'), key: 'issued', width: 160 },
  { title: t('actions'), key: 'actions', width: 230, fixed: 'right' as const },
]); // tổng 1180
const certStatusOptions = computed(() => [
  { value: '', label: tx('Tất cả trạng thái', 'All statuses') },
  { value: 'Issued', label: tx('Đã cấp', 'Issued') },
  { value: 'Revoked', label: tx('Đã thu hồi', 'Revoked') },
]);
</script>

<template>
  <Row :gutter="[12, 12]">
    <Col v-for="k in kpis" :key="k.title" :xs="24" :md="8">
      <Card size="small">
        <Statistic :title="k.title" :value="k.value"
          :value-style="k.color ? { color: k.color } : undefined" />
      </Card>
    </Col>
  </Row>

  <h3 style="margin: 20px 0 12px">{{ tx('Kiểm tra mã xác thực chứng chỉ', 'Verify a certificate code') }}</h3>
  <Space wrap>
    <Input v-model:value="verifyCode" allow-clear style="width: 320px"
      :placeholder="tx('Nhập mã xác thực in trên chứng chỉ…', 'Enter verification code…')"
      @press-enter="submitVerify" />
    <Button type="primary" :loading="verifyLoading" @click="submitVerify">
      {{ tx('Kiểm tra', 'Verify') }}
    </Button>
  </Space>
  <Alert v-if="verifyError" type="error" show-icon style="margin-top: 12px" :message="verifyError" />
  <Alert v-else-if="verifyResult" show-icon style="margin-top: 12px"
    :type="verifyResult.valid ? 'success' : 'error'"
    :message="verifyResult.valid
      ? tx('Chứng chỉ hợp lệ', 'Valid certificate')
      : tx('Chứng chỉ không còn hiệu lực hoặc mã không đúng', 'Certificate is invalid or revoked')"
    :description="[
      verifyResult.studentName,
      verifyResult.courseName,
      verifyResult.className,
      verifyResult.cefrLevel ? `CEFR ${verifyResult.cefrLevel}` : '',
      verifyResult.grade ? `${tx('Xếp loại', 'Grade')} ${gradeLabel(verifyResult.grade)}` : '',
      verifyResult.finalScore !== undefined ? `${tx('Điểm', 'Score')} ${fmtScore(verifyResult.finalScore)}` : '',
      verifyResult.certificateNo ? `${tx('Số hiệu', 'No.')} ${verifyResult.certificateNo}` : '',
      verifyResult.issuedAt ? `${tx('Cấp ngày', 'Issued')} ${fmtDate(verifyResult.issuedAt)}` : '',
      verifyResult.status ? statusLabel(verifyResult.status) : '',
    ].filter(Boolean).join(' · ')" />

  <h3 style="margin: 24px 0 12px">{{ tx('Ứng viên theo lớp & bảng điểm', 'Class candidates & transcript') }}</h3>
  <Space wrap style="margin-bottom: 12px">
    <Select v-model:value="classId" :options="classOptions" show-search option-filter-prop="label"
      style="width: 340px" :placeholder="tx('Chọn lớp để xem bảng điểm…', 'Select a class…')"
      @change="onClassChange" />
    <Button :loading="candidateLoading" @click="loadAll">{{ t('refresh') }}</Button>
  </Space>
  <Alert v-if="classError" type="error" show-icon :message="classError">
    <template #action><Button size="small" @click="loadClasses">{{ t('retry') }}</Button></template>
  </Alert>
  <Alert v-else-if="candidateError" type="error" show-icon :message="candidateError">
    <template #action><Button size="small" @click="loadCandidates">{{ t('retry') }}</Button></template>
  </Alert>
  <Spin v-else :spinning="candidateLoading">
    <Table :data-source="candidates" :columns="candidateColumns" size="small"
      row-key="studentId" :scroll="{ x: 1140 }"
      :pagination="{ pageSize: 20, showTotal: (total: number) => `${t('total')}: ${total}` }">
      <template #emptyText>
        <Empty :description="classId
          ? tx('Lớp này chưa có học viên nào để xét cấp chứng chỉ.', 'No students in this class yet.')
          : tx('Chưa có lớp học nào. Tạo lớp và xếp học viên trước khi cấp chứng chỉ.', 'No classes yet. Create a class first.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'student'">
          <strong>{{ record.studentName || '—' }}</strong>
          <div style="color: #888; font-size: 12px">{{ record.studentCode || '' }}</div>
        </template>
        <template v-else-if="column.key === 'scores'">
          <div>
            {{ tx('Chuyên cần', 'Attendance') }} <strong>{{ pct(record.attendancePercent) }}</strong>
            · {{ tx('Bài tập', 'Homework') }} <strong>{{ pct(record.homeworkPercent) }}</strong>
          </div>
          <div style="color: #555">
            {{ tx('Thi', 'Exam') }} <strong>{{ pct(record.examPercent) }}</strong>
            · {{ tx('Thành thạo', 'Mastery') }} <strong>{{ pct(record.masteryPercent) }}</strong>
          </div>
        </template>
        <template v-else-if="column.key === 'final'">
          <div><strong style="font-size: 16px">{{ fmtScore(record.finalScore) }}</strong></div>
          <Tag :color="GRADE_META[record.grade]?.color ?? 'default'">{{ gradeLabel(record.grade) }}</Tag>
        </template>
        <template v-else-if="column.key === 'eligibility'">
          <Tag v-if="record.existingCertificateId" color="blue">
            {{ tx('Đã có chứng chỉ', 'Already certified') }}
          </Tag>
          <Tag v-else-if="record.eligible" color="green">
            {{ tx('Đủ điều kiện', 'Eligible') }}
          </Tag>
          <Tag v-else color="orange">{{ tx('Chưa đủ điều kiện', 'Not eligible yet') }}</Tag>
          <ul v-if="!record.eligible && reasonsOf(record as EcCertificateCandidate).length"
            style="margin: 6px 0 0; padding-left: 16px; color: #ad6800; font-size: 12px">
            <li v-for="r in reasonsOf(record as EcCertificateCandidate)" :key="r">{{ r }}</li>
          </ul>
        </template>
        <template v-else-if="column.key === 'actions'">
          <Tag v-if="record.existingCertificateId" color="blue">
            {{ record.existingCertificateNo || tx('Đã cấp', 'Issued') }}
          </Tag>
          <Button v-else size="small" :type="record.eligible ? 'primary' : 'default'"
            @click="openIssue(record as EcCertificateCandidate)">
            {{ record.eligible ? tx('Cấp chứng chỉ', 'Issue certificate') : tx('Cấp ngoại lệ', 'Issue exception') }}
          </Button>
        </template>
      </template>
    </Table>
  </Spin>

  <h3 style="margin: 24px 0 12px">{{ tx('Chứng chỉ đã cấp', 'Issued certificates') }}</h3>
  <Space wrap style="margin-bottom: 12px">
    <Input v-model:value="certSearch" allow-clear style="width: 300px"
      :placeholder="tx('Tìm tên học viên, số hiệu, mã xác thực…', 'Search student, number, code…')"
      @press-enter="onCertFilter" />
    <Select v-model:value="certStatus" :options="certStatusOptions" style="width: 200px"
      @change="onCertFilter" />
    <Button type="primary" @click="onCertFilter">{{ tx('Tìm', 'Search') }}</Button>
  </Space>
  <Alert v-if="certError" type="error" show-icon :message="certError">
    <template #action><Button size="small" @click="loadCerts">{{ t('retry') }}</Button></template>
  </Alert>
  <Spin v-else :spinning="certLoading">
    <Table :data-source="certs" :columns="certColumns" size="small" row-key="id"
      :scroll="{ x: 1180 }"
      :pagination="{ current: certPage, pageSize: CERT_PAGE_SIZE, total: certTotal,
        showTotal: (total: number) => `${t('total')}: ${total}`, onChange: onCertPageChange }">
      <template #emptyText>
        <Empty :description="tx(
          'Chưa có chứng chỉ nào khớp bộ lọc. Chọn lớp ở trên và cấp chứng chỉ cho học viên đủ điều kiện.',
          'No certificates match. Pick a class above and issue to eligible students.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'student'">
          <strong>{{ record.studentName || '—' }}</strong>
          <div style="color: #888; font-size: 12px">{{ record.studentCode || '' }}</div>
        </template>
        <template v-else-if="column.key === 'course'">
          <div>{{ record.courseName || '—' }}</div>
          <div style="color: #888; font-size: 12px">{{ record.className || '' }}</div>
        </template>
        <template v-else-if="column.key === 'certNo'">
          <div><strong>{{ record.certificateNo || '—' }}</strong></div>
          <div style="color: #888; font-size: 12px">
            {{ record.verificationCode || '' }}
            <Button v-if="record.verificationCode" type="link" size="small" style="padding: 0 4px"
              @click="copyText(record.verificationCode)">
              {{ tx('Sao chép mã', 'Copy code') }}
            </Button>
          </div>
        </template>
        <template v-else-if="column.key === 'result'">
          <div>
            <strong>{{ fmtScore(record.finalScore) }}</strong>
            <Tag :color="GRADE_META[record.grade]?.color ?? 'default'" style="margin-left: 6px">
              {{ gradeLabel(record.grade) }}
            </Tag>
          </div>
          <div style="color: #888; font-size: 12px">
            {{ record.cefrLevel ? `CEFR ${record.cefrLevel}` : '' }}
          </div>
        </template>
        <template v-else-if="column.key === 'issued'">
          <div>{{ fmtDate(record.issuedAt) }}</div>
          <Tag :color="STATUS_META[record.status]?.color ?? 'default'">{{ statusLabel(record.status) }}</Tag>
          <div v-if="record.revokeReason" style="color: #cf1322; font-size: 12px">
            {{ record.revokeReason }}
          </div>
        </template>
        <template v-else-if="column.key === 'actions'">
          <Space wrap>
            <Button size="small" type="primary" @click="openCert(record as EcCertificate)">
              {{ tx('Xem / In', 'View / Print') }}
            </Button>
            <Button v-if="record.status === 'Issued'" size="small" danger
              @click="openRevoke(record as EcCertificate)">
              {{ tx('Thu hồi', 'Revoke') }}
            </Button>
          </Space>
        </template>
      </template>
    </Table>
  </Spin>

  <Modal v-model:open="issueOpen" width="560px" :confirm-loading="issueSaving"
    :title="issueForce ? tx('Cấp chứng chỉ ngoại lệ', 'Issue exception certificate')
      : tx('Cấp chứng chỉ hoàn thành khóa', 'Issue course completion certificate')"
    :ok-text="issueForce ? tx('Cấp ngoại lệ', 'Issue exception') : tx('Cấp chứng chỉ', 'Issue')"
    :ok-button-props="{ danger: issueForce }" :cancel-text="t('cancel')" @ok="submitIssue">
    <Alert v-if="issueTarget" show-icon style="margin-bottom: 12px"
      :type="issueForce ? 'warning' : 'success'"
      :message="`${issueTarget.studentName ?? ''} — ${issueTarget.courseName ?? ''} · ${issueTarget.className ?? ''}`"
      :description="issueForce
        ? tx('Học viên chưa đủ điều kiện. Cấp ngoại lệ sẽ được ghi vết kèm lý do bên dưới.',
          'Student is not eligible yet. This exception is audited with your note below.')
        : `${tx('Điểm cuối', 'Final score')} ${fmtScore(issueTarget.finalScore)} · ${tx('Xếp loại', 'Grade')} ${gradeLabel(issueTarget.grade)}`" />
    <ul v-if="issueTarget && issueForce && reasonsOf(issueTarget).length"
      style="margin: 0 0 12px; padding-left: 18px; color: #ad6800">
      <li v-for="r in reasonsOf(issueTarget)" :key="r">{{ r }}</li>
    </ul>
    <Form layout="vertical">
      <FormItem :label="tx('Ghi chú', 'Note')" :required="issueForce">
        <Textarea v-model:value="issueNote" :rows="3"
          :placeholder="issueForce
            ? tx('VD: giám đốc duyệt cấp sớm do học viên chuyển trường…', 'E.g. director approved early issue…')
            : tx('Ghi chú kèm chứng chỉ (không bắt buộc)…', 'Optional note…')" />
      </FormItem>
    </Form>
  </Modal>

  <Modal v-model:open="revokeOpen" width="560px" :confirm-loading="revokeSaving"
    :title="tx('Thu hồi chứng chỉ', 'Revoke certificate')"
    :ok-text="tx('Thu hồi', 'Revoke')" :ok-button-props="{ danger: true }"
    :cancel-text="t('cancel')" @ok="submitRevoke">
    <Alert v-if="revokeTarget" type="warning" show-icon style="margin-bottom: 12px"
      :message="`${revokeTarget.studentName ?? ''} — ${revokeTarget.certificateNo ?? ''}`"
      :description="tx('Sau khi thu hồi, mã xác thực sẽ báo chứng chỉ không còn hiệu lực. Hành động này được ghi vết.',
        'After revoking, the verification code reports the certificate as invalid. This is audited.')" />
    <Form layout="vertical">
      <FormItem :label="tx('Lý do thu hồi', 'Revoke reason')" required>
        <Textarea v-model:value="revokeReason" :rows="3"
          :placeholder="tx('VD: cấp nhầm lớp, sai thông tin học viên…', 'E.g. issued to wrong class…')" />
      </FormItem>
    </Form>
  </Modal>

  <Modal v-model:open="certOpen" width="1120px" :title="tx('Chứng chỉ hoàn thành khóa', 'Course completion certificate')">
    <div v-if="certPreview" id="ec-cert-print" class="ec-cert">
      <div class="ec-cert-frame">
        <div v-if="certPreview.status === 'Revoked'" class="ec-cert-watermark">
          {{ tx('ĐÃ THU HỒI', 'REVOKED') }}
        </div>
        <div class="ec-cert-center">{{ centerName || tx('Trung tâm Anh ngữ', 'English Center') }}</div>
        <div class="ec-cert-subtitle">{{ tx('Chứng nhận hoàn thành khóa học tiếng Anh', 'Certificate of English course completion') }}</div>
        <h2 class="ec-cert-title">{{ tx('CHỨNG CHỈ HOÀN THÀNH KHÓA', 'CERTIFICATE OF COMPLETION') }}</h2>
        <div class="ec-cert-award">{{ tx('Trân trọng chứng nhận học viên', 'This is to certify that') }}</div>
        <div class="ec-cert-student">{{ certPreview.studentName || '—' }}</div>
        <div class="ec-cert-detail">
          {{ tx('đã hoàn thành khóa', 'has completed the course') }}
          <strong>{{ certPreview.courseName || '—' }}</strong>
          <span v-if="certPreview.className"> · {{ tx('Lớp', 'Class') }} {{ certPreview.className }}</span>
          <span v-if="certPreview.cefrLevel"> · CEFR <strong>{{ certPreview.cefrLevel }}</strong></span>
        </div>
        <div class="ec-cert-result">
          <span>{{ tx('Xếp loại', 'Grade') }}: <strong>{{ gradeLabel(certPreview.grade) }}</strong></span>
          <span>{{ tx('Điểm cuối', 'Final score') }}: <strong>{{ fmtScore(certPreview.finalScore) }}</strong></span>
        </div>
        <table class="ec-cert-scores">
          <thead>
            <tr>
              <th>{{ tx('Chuyên cần', 'Attendance') }}</th>
              <th>{{ tx('Bài tập', 'Homework') }}</th>
              <th>{{ tx('Thi', 'Exam') }}</th>
              <th>{{ tx('Thành thạo', 'Mastery') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{{ pct(certPreview.attendancePercent) }}</td>
              <td>{{ pct(certPreview.homeworkPercent) }}</td>
              <td>{{ pct(certPreview.examPercent) }}</td>
              <td>{{ pct(certPreview.masteryPercent) }}</td>
            </tr>
          </tbody>
        </table>
        <div class="ec-cert-foot">
          <div class="ec-cert-meta">
            <div>{{ tx('Số hiệu', 'Certificate no.') }}: <strong>{{ certPreview.certificateNo || '—' }}</strong></div>
            <div>{{ tx('Mã xác thực', 'Verification code') }}: <strong>{{ certPreview.verificationCode || '—' }}</strong></div>
            <div>{{ tx('Ngày cấp', 'Issued on') }}: {{ fmtDate(certPreview.issuedAt) }}</div>
          </div>
          <div class="ec-cert-sign">
            <div>{{ fmtDate(certPreview.issuedAt) }}</div>
            <div><strong>{{ tx('Giám đốc trung tâm', 'Center director') }}</strong></div>
            <div class="ec-cert-sign-note">{{ tx('(Ký, đóng dấu, ghi rõ họ tên)', '(Sign, stamp and print name)') }}</div>
          </div>
        </div>
      </div>
    </div>
    <template #footer>
      <Button v-if="certPreview?.verificationCode" @click="copyText(certPreview.verificationCode)">
        {{ tx('Sao chép mã xác thực', 'Copy verification code') }}
      </Button>
      <Button @click="certOpen = false">{{ tx('Đóng', 'Close') }}</Button>
      <Button type="primary" :disabled="!certPreview" @click="printCert">
        {{ tx('In A4 ngang / Lưu PDF', 'Print A4 landscape / Save PDF') }}
      </Button>
    </template>
  </Modal>
</template>

<style>
.ec-cert { color: #14213d; background: #fffdf5; padding: 10px; box-sizing: border-box; }
.ec-cert-frame {
  position: relative; border: 3px double #b8860b; outline: 1px solid #14213d; outline-offset: -10px;
  padding: 34px 48px 28px; text-align: center; aspect-ratio: 297 / 210;
  display: flex; flex-direction: column; justify-content: center; box-sizing: border-box;
}
.ec-cert-watermark {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font-size: 72px; font-weight: 800; color: rgba(207, 19, 34, 0.16);
  transform: rotate(-18deg); pointer-events: none; letter-spacing: 4px;
}
.ec-cert-center { font-size: 22px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
.ec-cert-subtitle { color: #666; margin-top: 4px; font-style: italic; }
.ec-cert-title { margin: 18px 0 6px; font-size: 34px; letter-spacing: 2px; color: #8a6408; }
.ec-cert-award { color: #444; }
.ec-cert-student {
  font-size: 36px; font-weight: 700; margin: 8px auto 4px; padding: 0 32px 6px;
  border-bottom: 1px solid #b8860b; min-width: 55%;
}
.ec-cert-detail { font-size: 16px; margin-top: 8px; }
.ec-cert-result { display: flex; justify-content: center; gap: 36px; margin-top: 10px; font-size: 16px; }
.ec-cert-scores { margin: 16px auto 0; border-collapse: collapse; min-width: 70%; }
.ec-cert-scores th, .ec-cert-scores td { border: 1px solid #d9c58a; padding: 6px 18px; }
.ec-cert-scores th { background: #faf3dd; font-weight: 600; }
.ec-cert-foot {
  display: flex; justify-content: space-between; align-items: flex-end; gap: 32px;
  margin-top: 22px; text-align: left; font-size: 13px;
}
.ec-cert-meta div { margin-top: 3px; }
.ec-cert-sign { text-align: center; min-width: 240px; min-height: 96px; }
.ec-cert-sign-note { color: #666; font-size: 12px; margin-top: 2px; }
@media screen {
  .ec-cert-print-clone { display: none; }
}
@media print {
  @page { size: A4 landscape; margin: 10mm; }
  body.ec-printing-cert > *:not(.ec-cert-print-clone) { display: none !important; }
  .ec-cert-print-clone { display: block !important; }
  .ec-cert-print-clone .ec-cert { padding: 0; }
}
</style>
