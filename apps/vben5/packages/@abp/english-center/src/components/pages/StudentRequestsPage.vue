<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Input, InputNumber, Modal,
  Popconfirm, Radio, RadioGroup, Row, Select, Space, Spin, Statistic, Table,
  Tag, Textarea, message,
} from 'ant-design-vue';
import { ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcStudentRequest, EcStudentRequestStatus, EcStudentRequestType } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
const PERM_CREATE = ['EnglishCenter.StudentRequests.Create'];
const PERM_APPROVE = ['EnglishCenter.StudentRequests.Approve'];
// Backend CancelAsync yêu cầu StudentRequests.Edit (học viên/phụ huynh hủy yêu cầu của mình qua portal).
const PERM_CANCEL = ['EnglishCenter.StudentRequests.Edit'];

const typeMeta: Record<EcStudentRequestType, { color: string; vi: string; en: string }> = {
  Refund: { color: 'red', vi: 'Hoàn phí', en: 'Refund' },
  Reserve: { color: 'gold', vi: 'Bảo lưu', en: 'Reserve' },
  Transfer: { color: 'blue', vi: 'Chuyển lớp', en: 'Class transfer' },
};
const statusMeta: Record<EcStudentRequestStatus, { color: string; vi: string; en: string }> = {
  Pending: { color: 'orange', vi: 'Chờ duyệt', en: 'Pending' },
  Approved: { color: 'green', vi: 'Đã duyệt', en: 'Approved' },
  Rejected: { color: 'red', vi: 'Đã từ chối', en: 'Rejected' },
  Cancelled: { color: 'default', vi: 'Đã hủy', en: 'Cancelled' },
};
const typeOf = (r: EcStudentRequest): EcStudentRequestType => (typeMeta[r.type] ? r.type : 'Refund');
const statusOf = (r: EcStudentRequest): EcStudentRequestStatus => (statusMeta[r.status] ? r.status : 'Pending');
const shortDate = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN');
};
const shortDateTime = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' });
};
const moneyFmt = (v: any) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const moneyParse = (v: any) => String(v ?? '').replace(/[^\d]/g, '');

const loading = ref(false);
const error = ref('');
const items = ref<EcStudentRequest[]>([]);
const total = ref(0);
const counts = reactive<Record<string, number>>({ all: 0, Pending: 0, Approved: 0, Rejected: 0, Cancelled: 0 });
const filters = reactive({
  status: '' as '' | EcStudentRequestStatus,
  type: '' as '' | EcStudentRequestType,
  search: '',
});

const kpis = computed(() => [
  { key: '', title: tx('Tổng yêu cầu', 'Total requests'), value: counts.all, color: undefined as string | undefined },
  { key: 'Pending', title: tx('Chờ duyệt', 'Pending'), value: counts.Pending, color: '#d46b08' },
  { key: 'Approved', title: tx('Đã duyệt / đã thực thi', 'Approved / executed'), value: counts.Approved, color: '#389e0d' },
  { key: 'Rejected', title: tx('Đã từ chối', 'Rejected'), value: counts.Rejected, color: '#cf1322' },
  { key: 'Cancelled', title: tx('Đã hủy', 'Cancelled'), value: counts.Cancelled, color: undefined as string | undefined },
]);
const visible = computed(() => {
  const q = filters.search.trim().toLowerCase();
  if (!q) return items.value;
  return items.value.filter((r) =>
    [r.studentName, r.reason, r.fromClassName, r.toClassName, r.invoiceCode]
      .some((v) => String(v ?? '').toLowerCase().includes(q)));
});

async function loadCounts() {
  const statuses: ('' | EcStudentRequestStatus)[] = ['', 'Pending', 'Approved', 'Rejected', 'Cancelled'];
  const results = await Promise.allSettled(statuses.map((status) =>
    api.studentRequests({ status: status || undefined, type: filters.type || undefined, maxResultCount: 1 })));
  results.forEach((res, i) => {
    if (res.status === 'fulfilled') counts[statuses[i] || 'all'] = res.value.totalCount ?? 0;
  });
}
async function load() {
  loading.value = true; error.value = '';
  try {
    const res = await api.studentRequests({
      status: filters.status || undefined,
      type: filters.type || undefined,
      maxResultCount: 200,
    });
    items.value = res.items; total.value = res.totalCount;
  } catch (e) {
    items.value = []; total.value = 0;
    error.value = ecErrorMessage(e, t('error'));
  } finally { loading.value = false; }
  loadCounts();
}
function setStatus(status: '' | EcStudentRequestStatus) {
  filters.status = status;
  load();
}
onMounted(load);

/* ---- Tạo yêu cầu mới ---- */
interface Opt { label: string; value: string; studentId?: string; amount?: number }
const createOpen = ref(false);
const createSaving = ref(false);
const optionsLoading = ref(false);
const studentOpts = ref<Opt[]>([]);
const classOpts = ref<Opt[]>([]);
const invoiceOptsAll = ref<Opt[]>([]);
const form = reactive({
  studentId: undefined as string | undefined,
  type: 'Refund' as EcStudentRequestType,
  reason: '',
  fromClassId: undefined as string | undefined,
  toClassId: undefined as string | undefined,
  invoiceId: undefined as string | undefined,
  requestedAmount: undefined as number | undefined,
  effectiveDate: '',
  resumeDate: '',
});
const invoiceOpts = computed(() => {
  const own = invoiceOptsAll.value.filter((o) => !o.studentId || o.studentId === form.studentId);
  return own.length ? own : invoiceOptsAll.value;
});
async function loadOptions() {
  if (studentOpts.value.length && classOpts.value.length) return;
  optionsLoading.value = true;
  const [students, classes, invoices] = await Promise.allSettled([
    api.list('students', { maxResultCount: 200 }),
    api.list('classes', { maxResultCount: 200 }),
    api.list('invoices', { maxResultCount: 200 }),
  ]);
  if (students.status === 'fulfilled')
    studentOpts.value = students.value.items.filter((s: any) => s.id).map((s: any) => ({
      value: s.id,
      label: [s.fullName ?? s.name ?? s.id, s.code ?? s.studentCode].filter(Boolean).join(' · '),
    }));
  if (classes.status === 'fulfilled')
    classOpts.value = classes.value.items.filter((c: any) => c.id).map((c: any) => ({
      value: c.id,
      label: [c.name ?? c.code ?? c.id, c.courseName].filter(Boolean).join(' · '),
    }));
  if (invoices.status === 'fulfilled')
    invoiceOptsAll.value = invoices.value.items.filter((i: any) => i.id).map((i: any) => ({
      value: i.id, studentId: i.studentId,
      amount: i.remainingAmount ?? i.paidAmount ?? i.totalAmount ?? i.amount,
      label: [i.code ?? i.id, i.studentName, formatMoney(i.remainingAmount ?? i.totalAmount ?? i.amount)]
        .filter(Boolean).join(' · '),
    }));
  optionsLoading.value = false;
}
function openCreate() {
  Object.assign(form, {
    studentId: undefined, type: 'Refund', reason: '', fromClassId: undefined,
    toClassId: undefined, invoiceId: undefined, requestedAmount: undefined,
    effectiveDate: '', resumeDate: '',
  });
  createOpen.value = true;
  loadOptions();
}
function onInvoiceChange(id: any) {
  const inv = invoiceOptsAll.value.find((o) => o.value === id);
  if (inv?.amount && !form.requestedAmount) form.requestedAmount = Number(inv.amount);
}
function validateCreate(): string {
  if (!form.studentId) return tx('Vui lòng chọn học viên.', 'Please select a student.');
  if (!form.reason.trim()) return tx('Vui lòng nhập lý do yêu cầu.', 'Please enter the reason.');
  if (form.type === 'Refund') {
    if (!form.invoiceId) return tx('Hoàn phí cần chọn hóa đơn gốc.', 'A refund needs the original invoice.');
    if (!form.requestedAmount || form.requestedAmount <= 0)
      return tx('Vui lòng nhập số tiền đề nghị hoàn lớn hơn 0.', 'Enter a refund amount greater than 0.');
  }
  if (form.type === 'Reserve') {
    if (!form.fromClassId) return tx('Bảo lưu cần chọn lớp đang học.', 'A reserve needs the current class.');
    if (!form.effectiveDate || !form.resumeDate)
      return tx('Bảo lưu cần ngày hiệu lực và ngày học lại dự kiến.', 'A reserve needs effective and resume dates.');
    if (form.resumeDate <= form.effectiveDate)
      return tx('Ngày học lại phải sau ngày hiệu lực bảo lưu.', 'Resume date must be after the effective date.');
  }
  if (form.type === 'Transfer') {
    if (!form.fromClassId || !form.toClassId)
      return tx('Chuyển lớp cần chọn lớp đi và lớp đến.', 'A transfer needs both from and to classes.');
    if (form.fromClassId === form.toClassId)
      return tx('Lớp đến phải khác lớp đi.', 'Destination class must differ from the current class.');
  }
  return '';
}
async function submitCreate() {
  const invalid = validateCreate();
  if (invalid) { message.warning(invalid); return; }
  createSaving.value = true;
  try {
    await api.createStudentRequest({
      studentId: form.studentId!, type: form.type, reason: form.reason.trim(),
      fromClassId: form.type === 'Refund' ? undefined : form.fromClassId,
      toClassId: form.type === 'Transfer' ? form.toClassId : undefined,
      invoiceId: form.type === 'Refund' ? form.invoiceId : undefined,
      requestedAmount: form.type === 'Refund' ? form.requestedAmount : undefined,
      effectiveDate: form.type === 'Reserve' ? form.effectiveDate : undefined,
      resumeDate: form.type === 'Reserve' ? form.resumeDate : undefined,
    });
    message.success(tx('Đã tạo yêu cầu, đang chờ duyệt.', 'Request created and awaiting approval.'));
    createOpen.value = false;
    filters.status = 'Pending';
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { createSaving.value = false; }
}

/* ---- Duyệt / Từ chối / Hủy ---- */
const approveOpen = ref(false);
const approveRow = ref<EcStudentRequest | null>(null);
const approveSaving = ref(false);
const approveForm = reactive({ approvedAmount: undefined as number | undefined, reviewNote: '' });
const approveWarning = computed(() => {
  const row = approveRow.value; if (!row) return '';
  if (row.type === 'Refund')
    return tx(`Duyệt sẽ THỰC THI THẬT: ghi nhận hoàn ${formatMoney(approveForm.approvedAmount ?? row.requestedAmount)} cho hóa đơn ${row.invoiceCode ?? ''}, công nợ/sổ quỹ sẽ thay đổi ngay. Không hoàn tác tự động được.`,
      `Approving EXECUTES for real: a refund of ${formatMoney(approveForm.approvedAmount ?? row.requestedAmount)} against invoice ${row.invoiceCode ?? ''}; debt/cashbook change immediately and cannot be auto-undone.`);
  if (row.type === 'Reserve')
    return tx(`Duyệt sẽ THỰC THI THẬT: bảo lưu học viên khỏi lớp ${row.fromClassName ?? ''} từ ${shortDate(row.effectiveDate)}, học lại dự kiến ${shortDate(row.resumeDate)}.`,
      `Approving EXECUTES for real: the student is reserved out of ${row.fromClassName ?? ''} from ${shortDate(row.effectiveDate)}, resuming ${shortDate(row.resumeDate)}.`);
  return tx(`Duyệt sẽ THỰC THI THẬT: chuyển học viên từ lớp ${row.fromClassName ?? ''} sang lớp ${row.toClassName ?? ''} ngay.`,
    `Approving EXECUTES for real: the student moves from ${row.fromClassName ?? ''} to ${row.toClassName ?? ''} immediately.`);
});
function openApprove(row: EcStudentRequest) {
  approveRow.value = row;
  approveForm.approvedAmount = row.requestedAmount;
  approveForm.reviewNote = '';
  approveOpen.value = true;
}
async function submitApprove() {
  const row = approveRow.value; if (!row) return;
  if (row.type === 'Refund' && (!approveForm.approvedAmount || approveForm.approvedAmount <= 0)) {
    message.warning(tx('Vui lòng nhập số tiền duyệt hoàn lớn hơn 0.', 'Enter an approved refund amount greater than 0.'));
    return;
  }
  approveSaving.value = true;
  try {
    await api.approveStudentRequest(row.id, {
      approvedAmount: row.type === 'Refund' ? approveForm.approvedAmount : undefined,
      reviewNote: approveForm.reviewNote.trim() || undefined,
    });
    message.success(tx('Đã duyệt và thực thi yêu cầu.', 'Request approved and executed.'));
    approveOpen.value = false;
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { approveSaving.value = false; }
}

const rejectOpen = ref(false);
const rejectRow = ref<EcStudentRequest | null>(null);
const rejectSaving = ref(false);
const rejectNote = ref('');
function openReject(row: EcStudentRequest) {
  rejectRow.value = row; rejectNote.value = ''; rejectOpen.value = true;
}
async function submitReject() {
  const row = rejectRow.value; if (!row) return;
  if (!rejectNote.value.trim()) {
    message.warning(tx('Từ chối bắt buộc nhập lý do để phụ huynh/học viên được giải thích rõ.', 'A rejection reason is required.'));
    return;
  }
  rejectSaving.value = true;
  try {
    await api.rejectStudentRequest(row.id, rejectNote.value.trim());
    message.success(tx('Đã từ chối yêu cầu.', 'Request rejected.'));
    rejectOpen.value = false;
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { rejectSaving.value = false; }
}

const cancellingId = ref('');
async function cancelRequest(row: EcStudentRequest) {
  cancellingId.value = row.id;
  try {
    await api.cancelStudentRequest(row.id);
    message.success(tx('Đã hủy yêu cầu.', 'Request cancelled.'));
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { cancellingId.value = ''; }
}

// Tổng width ~1160px: vừa vùng nội dung ở viewport 1440px (kể cả sidebar),
// không cột fixed nên không đè cột (bài học B3); màn nhỏ hơn scroll ngang.
const columns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 135 },
  { title: tx('Loại', 'Type'), key: 'type', width: 100 },
  { title: tx('Chi tiết', 'Details'), key: 'detail', width: 210 },
  { title: tx('Lý do', 'Reason'), key: 'reason', width: 140 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 105 },
  { title: tx('Ngày tạo', 'Created'), key: 'creationTime', width: 115 },
  { title: tx('Duyệt / Thực thi', 'Review / Execution'), key: 'review', width: 180 },
  { title: t('actions'), key: 'actions', width: 175 },
]);
</script>

<template>
  <Card :title="t('studentRequests')" :bordered="false">
    <template #extra>
      <Space wrap>
        <Button @click="load">{{ t('refresh') }}</Button>
        <Button type="primary" v-access:code="PERM_CREATE" @click="openCreate">
          {{ tx('Tạo yêu cầu mới', 'New request') }}
        </Button>
      </Space>
    </template>
    <Spin :spinning="loading">
      <Row :gutter="[12, 12]">
        <Col v-for="k in kpis" :key="k.key" :xs="12" :sm="8" :xl="4">
          <Card size="small" hoverable
            :style="filters.status === k.key ? { borderColor: '#1677ff' } : undefined"
            @click="setStatus(k.key as '' | EcStudentRequestStatus)">
            <Statistic :title="k.title" :value="k.value"
              :value-style="k.color ? { color: k.color } : undefined" />
          </Card>
        </Col>
      </Row>

      <Space wrap style="margin: 16px 0">
        <RadioGroup :value="filters.status" button-style="solid"
          @change="(e: any) => setStatus(e.target.value)">
          <Radio value="">{{ tx('Tất cả', 'All') }}</Radio>
          <Radio v-for="(m, key) in statusMeta" :key="key" :value="key">{{ tx(m.vi, m.en) }}</Radio>
        </RadioGroup>
        <Select v-model:value="filters.type" style="width: 200px" @change="load"
          :options="[
            { label: tx('Tất cả loại', 'All types'), value: '' },
            ...Object.entries(typeMeta).map(([value, m]) => ({ value, label: tx(m.vi, m.en) })),
          ]" />
        <Input v-model:value="filters.search" allow-clear style="width: 260px"
          :placeholder="tx('Tìm học viên, lớp, hóa đơn, lý do…', 'Search student, class, invoice, reason…')" />
      </Space>

      <Alert v-if="error" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('Không tải được danh sách yêu cầu', 'Failed to load requests')"
        :description="error">
        <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
      </Alert>

      <Table v-else :data-source="visible" :columns="columns" row-key="id" size="small"
        :scroll="{ x: 'max-content' }"
        :pagination="{ pageSize: 20, showTotal: () => `${t('total')}: ${total}` }">
        <template #emptyText>
          <Empty :description="tx('Chưa có yêu cầu hoàn phí / bảo lưu / chuyển lớp nào ở bộ lọc này.', 'No refund / reserve / transfer requests for this filter yet.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'student'">
            <strong>{{ record.studentName || '—' }}</strong>
          </template>
          <template v-else-if="column.key === 'type'">
            <Tag :color="typeMeta[typeOf(record as EcStudentRequest)].color">
              {{ tx(typeMeta[typeOf(record as EcStudentRequest)].vi, typeMeta[typeOf(record as EcStudentRequest)].en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'detail'">
            <template v-if="record.type === 'Refund'">
              <div>{{ tx('Hóa đơn', 'Invoice') }}: <strong>{{ record.invoiceCode || '—' }}</strong></div>
              <div>{{ tx('Đề nghị hoàn', 'Requested') }}: <strong>{{ formatMoney(record.requestedAmount) }}</strong></div>
              <div v-if="record.approvedAmount !== undefined && record.approvedAmount !== null" style="color: #389e0d">
                {{ tx('Đã duyệt hoàn', 'Approved refund') }}: <strong>{{ formatMoney(record.approvedAmount) }}</strong>
              </div>
            </template>
            <template v-else-if="record.type === 'Reserve'">
              <div>{{ tx('Lớp bảo lưu', 'Class') }}: <strong>{{ record.fromClassName || '—' }}</strong></div>
              <div style="color: #666">
                {{ tx('Từ', 'From') }} {{ shortDate(record.effectiveDate) }}
                → {{ tx('học lại', 'resume') }} {{ shortDate(record.resumeDate) }}
              </div>
            </template>
            <template v-else>
              <div><strong>{{ record.fromClassName || '—' }}</strong> → <strong>{{ record.toClassName || '—' }}</strong></div>
              <div v-if="record.effectiveDate" style="color: #666">
                {{ tx('Hiệu lực', 'Effective') }}: {{ shortDate(record.effectiveDate) }}
              </div>
            </template>
          </template>
          <template v-else-if="column.key === 'reason'">
            <span style="white-space: pre-wrap">{{ record.reason || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag :color="statusMeta[statusOf(record as EcStudentRequest)].color">
              {{ tx(statusMeta[statusOf(record as EcStudentRequest)].vi, statusMeta[statusOf(record as EcStudentRequest)].en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'creationTime'">{{ shortDateTime(record.creationTime) }}</template>
          <template v-else-if="column.key === 'review'">
            <div v-if="record.reviewedAt" style="color: #666">
              {{ tx('Duyệt lúc', 'Reviewed') }} {{ shortDateTime(record.reviewedAt) }}
              <span v-if="record.reviewedByUserId"> · {{ tx('bởi', 'by') }} {{ String(record.reviewedByUserId).slice(0, 8) }}…</span>
            </div>
            <div v-if="record.reviewNote" style="white-space: pre-wrap">{{ record.reviewNote }}</div>
            <div v-if="record.executedAt" style="color: #389e0d">
              {{ tx('Đã thực thi', 'Executed') }} {{ shortDateTime(record.executedAt) }}
            </div>
            <div v-if="record.executionNote" style="color: #666; white-space: pre-wrap">{{ record.executionNote }}</div>
            <span v-if="!record.reviewedAt && !record.reviewNote && !record.executedAt" style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space v-if="record.status === 'Pending'" wrap>
              <Button size="small" type="primary" v-access:code="PERM_APPROVE"
                @click="openApprove(record as EcStudentRequest)">
                {{ tx('Duyệt', 'Approve') }}
              </Button>
              <Button size="small" danger v-access:code="PERM_APPROVE"
                @click="openReject(record as EcStudentRequest)">
                {{ tx('Từ chối', 'Reject') }}
              </Button>
              <Popconfirm v-access:code="PERM_CANCEL"
                :title="tx('Hủy yêu cầu đang chờ duyệt này?', 'Cancel this pending request?')"
                :ok-text="tx('Hủy yêu cầu', 'Cancel request')" :cancel-text="tx('Giữ lại', 'Keep')"
                @confirm="cancelRequest(record as EcStudentRequest)">
                <Button size="small" :loading="cancellingId === record.id">{{ t('cancel') }}</Button>
              </Popconfirm>
            </Space>
            <span v-else style="color: #999">—</span>
          </template>
        </template>
      </Table>
    </Spin>

    <!-- Tạo yêu cầu -->
    <Modal v-model:open="createOpen" :confirm-loading="createSaving" width="640px"
      :title="tx('Tạo yêu cầu hoàn phí / bảo lưu / chuyển lớp', 'New refund / reserve / transfer request')"
      :ok-text="tx('Gửi yêu cầu', 'Submit request')" :cancel-text="t('cancel')" @ok="submitCreate">
      <Spin :spinning="optionsLoading">
        <Form layout="vertical">
          <FormItem :label="tx('Loại yêu cầu', 'Request type')" required>
            <RadioGroup v-model:value="form.type" button-style="solid">
              <Radio v-for="(m, key) in typeMeta" :key="key" :value="key">{{ tx(m.vi, m.en) }}</Radio>
            </RadioGroup>
          </FormItem>
          <FormItem :label="tx('Học viên', 'Student')" required>
            <Select v-model:value="form.studentId" show-search allow-clear
              :placeholder="tx('Chọn học viên', 'Select student')" :options="studentOpts"
              :filter-option="(input: string, opt: any) => String(opt.label).toLowerCase().includes(input.toLowerCase())" />
          </FormItem>
          <template v-if="form.type === 'Refund'">
            <FormItem :label="tx('Hóa đơn gốc', 'Original invoice')" required>
              <Select v-model:value="form.invoiceId" show-search allow-clear
                :placeholder="tx('Chọn hóa đơn đã thu', 'Select the paid invoice')" :options="invoiceOpts"
                :filter-option="(input: string, opt: any) => String(opt.label).toLowerCase().includes(input.toLowerCase())"
                @change="onInvoiceChange" />
            </FormItem>
            <FormItem :label="tx('Số tiền đề nghị hoàn', 'Requested refund amount')" required>
              <InputNumber v-model:value="form.requestedAmount" style="width: 100%" :min="0"
                :formatter="moneyFmt" :parser="moneyParse" addon-after="₫" />
            </FormItem>
          </template>
          <template v-if="form.type === 'Reserve'">
            <FormItem :label="tx('Lớp đang học (bảo lưu khỏi lớp này)', 'Current class to reserve from')" required>
              <Select v-model:value="form.fromClassId" show-search allow-clear
                :placeholder="tx('Chọn lớp', 'Select class')" :options="classOpts"
                :filter-option="(input: string, opt: any) => String(opt.label).toLowerCase().includes(input.toLowerCase())" />
            </FormItem>
            <Row :gutter="12">
              <Col :xs="24" :sm="12">
                <FormItem :label="tx('Ngày hiệu lực bảo lưu', 'Reserve effective date')" required>
                  <Input v-model:value="form.effectiveDate" type="date" />
                </FormItem>
              </Col>
              <Col :xs="24" :sm="12">
                <FormItem :label="tx('Ngày học lại dự kiến', 'Expected resume date')" required>
                  <Input v-model:value="form.resumeDate" type="date" />
                </FormItem>
              </Col>
            </Row>
          </template>
          <template v-if="form.type === 'Transfer'">
            <FormItem :label="tx('Lớp hiện tại (lớp đi)', 'Current class (from)')" required>
              <Select v-model:value="form.fromClassId" show-search allow-clear
                :placeholder="tx('Chọn lớp đi', 'Select from class')" :options="classOpts"
                :filter-option="(input: string, opt: any) => String(opt.label).toLowerCase().includes(input.toLowerCase())" />
            </FormItem>
            <FormItem :label="tx('Lớp chuyển đến', 'Destination class (to)')" required>
              <Select v-model:value="form.toClassId" show-search allow-clear
                :placeholder="tx('Chọn lớp đến', 'Select to class')" :options="classOpts"
                :filter-option="(input: string, opt: any) => String(opt.label).toLowerCase().includes(input.toLowerCase())" />
            </FormItem>
          </template>
          <FormItem :label="tx('Lý do', 'Reason')" required>
            <Textarea v-model:value="form.reason" :rows="3"
              :placeholder="tx('VD: Gia đình chuyển nơi ở; lịch học trùng trường…', 'E.g. family relocating; schedule clash…')" />
          </FormItem>
          <Alert type="info" show-icon
            :message="tx('Yêu cầu sẽ ở trạng thái Chờ duyệt. Chỉ khi người có quyền duyệt bấm Duyệt thì tiền/lớp mới thay đổi thật.',
              'The request stays Pending. Money/class only change for real after an approver approves it.')" />
        </Form>
      </Spin>
    </Modal>

    <!-- Duyệt -->
    <Modal v-model:open="approveOpen" :confirm-loading="approveSaving" width="600px"
      :title="tx('Duyệt yêu cầu', 'Approve request')"
      :ok-text="tx('Duyệt & thực thi', 'Approve & execute')" :cancel-text="t('cancel')" @ok="submitApprove">
      <p v-if="approveRow">
        <Tag :color="typeMeta[typeOf(approveRow)].color">
          {{ tx(typeMeta[typeOf(approveRow)].vi, typeMeta[typeOf(approveRow)].en) }}
        </Tag>
        <strong>{{ approveRow.studentName }}</strong>
        <span v-if="approveRow.reason"> — {{ approveRow.reason }}</span>
      </p>
      <Alert type="warning" show-icon style="margin-bottom: 12px" :message="approveWarning" />
      <Form layout="vertical">
        <FormItem v-if="approveRow?.type === 'Refund'"
          :label="tx(`Số tiền duyệt hoàn (đề nghị: ${formatMoney(approveRow.requestedAmount)})`, `Approved refund amount (requested: ${formatMoney(approveRow.requestedAmount)})`)" required>
          <InputNumber v-model:value="approveForm.approvedAmount" style="width: 100%" :min="0"
            :formatter="moneyFmt" :parser="moneyParse" addon-after="₫" />
        </FormItem>
        <FormItem :label="tx('Ghi chú duyệt', 'Review note')">
          <Textarea v-model:value="approveForm.reviewNote" :rows="3"
            :placeholder="tx('VD: Đã đối chiếu chính sách hoàn phí, trừ phí giữ chỗ…', 'E.g. checked refund policy, deducted holding fee…')" />
        </FormItem>
      </Form>
    </Modal>

    <!-- Từ chối -->
    <Modal v-model:open="rejectOpen" :confirm-loading="rejectSaving" width="560px"
      :title="tx('Từ chối yêu cầu', 'Reject request')" :ok-button-props="{ danger: true }"
      :ok-text="tx('Từ chối', 'Reject')" :cancel-text="t('cancel')" @ok="submitReject">
      <p v-if="rejectRow">
        <Tag :color="typeMeta[typeOf(rejectRow)].color">
          {{ tx(typeMeta[typeOf(rejectRow)].vi, typeMeta[typeOf(rejectRow)].en) }}
        </Tag>
        <strong>{{ rejectRow.studentName }}</strong>
        <span v-if="rejectRow.reason"> — {{ rejectRow.reason }}</span>
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Lý do từ chối (bắt buộc)', 'Rejection reason (required)')" required>
          <Textarea v-model:value="rejectNote" :rows="3"
            :placeholder="tx('VD: Quá thời hạn hoàn phí theo chính sách; lớp đến đã đầy…', 'E.g. past refund deadline; destination class is full…')" />
        </FormItem>
      </Form>
    </Modal>
  </Card>
</template>
