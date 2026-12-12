<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Xin nghỉ duyệt + học bù tự chọn slot (B9) — tab trong trang Điểm danh hiện có.
 * Contract: parent/leave-requests (GET, PUT {id}/review), makeup/credits,
 * makeup/slots?creditId&days, makeup/book, makeup/bookings/{creditId}/cancel.
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Col, Drawer, Empty, Form, FormItem, Input, Modal,
  Popconfirm, Row, Select, Space, Spin, Statistic, Table, Tag, Textarea, message,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcLeaveRequest, EcMakeupCredit, EcMakeupSlot } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

/* ---------- helpers ---------- */
const LEAVE_META: Record<string, { color: string; vi: string; en: string }> = {
  Pending: { color: 'gold', vi: 'Chờ duyệt', en: 'Pending' },
  Approved: { color: 'green', vi: 'Đã duyệt', en: 'Approved' },
  Rejected: { color: 'red', vi: 'Từ chối', en: 'Rejected' },
  Cancelled: { color: 'default', vi: 'Đã hủy', en: 'Cancelled' },
};
const CREDIT_META: Record<string, { color: string; vi: string; en: string }> = {
  Available: { color: 'green', vi: 'Còn dùng được', en: 'Available' },
  Booked: { color: 'blue', vi: 'Đã đặt học bù', en: 'Booked' },
  Used: { color: 'default', vi: 'Đã học bù', en: 'Used' },
  Expired: { color: 'red', vi: 'Hết hạn', en: 'Expired' },
};
const leaveLabel = (v?: string) =>
  LEAVE_META[v ?? ''] ? tx(LEAVE_META[v ?? '']!.vi, LEAVE_META[v ?? '']!.en) : v || '—';
const creditLabel = (v?: string) =>
  CREDIT_META[v ?? ''] ? tx(CREDIT_META[v ?? '']!.vi, CREDIT_META[v ?? '']!.en) : v || '—';
/** Ngày thuần YYYY-MM-DD giữ nguyên (không lệch múi giờ), còn lại format VN. */
function fmtDate(v?: string | null): string {
  if (!v) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
  if (m) return isEn.value ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN');
}
function fmtDateTime(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}
function fmtMinutes(v?: number | null): string {
  if (v === undefined || v === null || !Number.isFinite(Number(v))) return '—';
  const n = Math.max(0, Math.floor(Number(v)));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}
const fmtRange = (a?: number | null, b?: number | null) =>
  a === undefined || a === null ? '' : `${fmtMinutes(a)}–${fmtMinutes(b)}`;
function weekday(v?: string | null): string {
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v);
  return Number.isNaN(d.getTime()) ? ''
    : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN', { weekday: 'short' });
}

/* ---------- state ---------- */
const loading = ref(false);
const leaveError = ref('');
const creditError = ref('');
const leaves = ref<EcLeaveRequest[]>([]);
const leaveTotal = ref(0);
const pendingCount = ref(0);
const leaveStatus = ref<string>('Pending');
const leavePage = ref(1);
const LEAVE_PAGE_SIZE = 20;
const credits = ref<EcMakeupCredit[]>([]);
const creditStatus = ref<string>('');
const creditSearch = ref('');

const filteredCredits = computed(() => credits.value.filter((c) =>
  (!creditStatus.value || c.status === creditStatus.value)
  && (!creditSearch.value.trim()
    || (c.studentName ?? '').toLowerCase().includes(creditSearch.value.trim().toLowerCase()))));
const kpis = computed(() => [
  { title: tx('Đơn xin nghỉ chờ duyệt', 'Pending leave requests'), value: pendingCount.value, color: '#d46b08' },
  { title: tx('Credit học bù còn dùng', 'Makeup credits available'), value: credits.value.filter((c) => c.status === 'Available').length, color: '#389e0d' },
  { title: tx('Đã đặt học bù', 'Makeup sessions booked'), value: credits.value.filter((c) => c.status === 'Booked').length, color: undefined },
]);

async function loadLeaves() {
  try {
    leaveError.value = '';
    const params: Record<string, any> = {
      skipCount: (leavePage.value - 1) * LEAVE_PAGE_SIZE,
      maxResultCount: LEAVE_PAGE_SIZE,
    };
    if (leaveStatus.value) params.status = leaveStatus.value;
    if (leaveStatus.value === 'Pending' && leavePage.value === 1) {
      const res = await api.leaveRequests(params);
      leaves.value = res.items ?? [];
      leaveTotal.value = res.totalCount ?? leaves.value.length;
      pendingCount.value = leaveTotal.value;
    } else {
      const [res, pending] = await Promise.all([
        api.leaveRequests(params),
        api.leaveRequests({ skipCount: 0, maxResultCount: 1, status: 'Pending' }),
      ]);
      leaves.value = res.items ?? [];
      leaveTotal.value = res.totalCount ?? leaves.value.length;
      pendingCount.value = pending.totalCount ?? 0;
    }
  } catch (e) {
    leaves.value = []; leaveTotal.value = 0;
    leaveError.value = ecErrorMessage(e, t('error'));
  }
}
async function loadCredits() {
  try {
    creditError.value = '';
    credits.value = await api.makeupCredits();
  } catch (e) {
    credits.value = [];
    creditError.value = ecErrorMessage(e, t('error'));
  }
}
async function load() {
  loading.value = true;
  await Promise.all([loadLeaves(), loadCredits()]);
  loading.value = false;
}
onMounted(load);
function onLeaveStatusChange() { leavePage.value = 1; loadLeaves(); }
function onLeavePageChange(page: number) { leavePage.value = page; loadLeaves(); }

/* ---------- duyệt / từ chối đơn xin nghỉ ---------- */
const reviewOpen = ref(false);
const reviewSaving = ref(false);
const reviewTarget = ref<EcLeaveRequest | null>(null);
const reviewDecision = ref<'Approved' | 'Rejected'>('Approved');
const reviewNote = ref('');
function openReview(row: EcLeaveRequest, decision: 'Approved' | 'Rejected') {
  reviewTarget.value = row;
  reviewDecision.value = decision;
  reviewNote.value = row.reviewNote ?? '';
  reviewOpen.value = true;
}
async function submitReview() {
  if (!reviewTarget.value) return;
  if (reviewDecision.value === 'Rejected' && !reviewNote.value.trim()) {
    message.warning(tx('Vui lòng nhập ghi chú lý do từ chối để phụ huynh biết.',
      'Please enter a rejection note for the parent.'));
    return;
  }
  reviewSaving.value = true;
  try {
    await api.reviewLeaveRequest(reviewTarget.value.id, {
      status: reviewDecision.value,
      reviewNote: reviewNote.value.trim() || undefined,
    });
    message.success(reviewDecision.value === 'Approved'
      ? tx('Đã duyệt đơn xin nghỉ. Học viên được cấp credit học bù (nếu đủ điều kiện).',
        'Leave request approved. A makeup credit is granted if eligible.')
      : tx('Đã từ chối đơn xin nghỉ.', 'Leave request rejected.'));
    reviewOpen.value = false;
    await load(); // duyệt xong có thể phát sinh credit học bù mới
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { reviewSaving.value = false; }
}

/* ---------- chọn slot học bù / hủy đặt ---------- */
const slotOpen = ref(false);
const slotLoading = ref(false);
const slotError = ref('');
const slotCredit = ref<EcMakeupCredit | null>(null);
const slots = ref<EcMakeupSlot[]>([]);
const slotDays = ref(14);
const bookingSessionId = ref('');
const cancellingId = ref('');
async function loadSlots() {
  if (!slotCredit.value) return;
  slotLoading.value = true;
  slotError.value = '';
  try {
    slots.value = await api.makeupSlots(slotCredit.value.id, slotDays.value);
  } catch (e) {
    slots.value = [];
    slotError.value = ecErrorMessage(e, t('error'));
  } finally { slotLoading.value = false; }
}
function openSlots(credit: EcMakeupCredit) {
  slotCredit.value = credit;
  slotDays.value = 14;
  slots.value = [];
  slotOpen.value = true;
  loadSlots();
}
async function bookSlot(slot: EcMakeupSlot) {
  if (!slotCredit.value) return;
  bookingSessionId.value = slot.sessionId;
  try {
    await api.bookMakeup(slotCredit.value.id, slot.sessionId);
    message.success(tx(
      `Đã đặt học bù cho ${slotCredit.value.studentName ?? 'học viên'} vào ${fmtDate(slot.date)} ${fmtRange(slot.startMinutes, slot.endMinutes)}.`,
      `Makeup booked for ${slotCredit.value.studentName ?? 'student'} on ${fmtDate(slot.date)} ${fmtRange(slot.startMinutes, slot.endMinutes)}.`));
    slotOpen.value = false;
    await loadCredits();
  } catch (e) {
    message.error(ecErrorMessage(e));
    loadSlots(); // slot có thể vừa hết chỗ — tải lại danh sách thật
  } finally { bookingSessionId.value = ''; }
}
async function cancelBooking(credit: EcMakeupCredit) {
  cancellingId.value = credit.id;
  try {
    await api.cancelMakeupBooking(credit.id);
    message.success(tx('Đã hủy đặt học bù, credit được trả lại để chọn slot khác.',
      'Makeup booking cancelled; the credit is available again.'));
    await loadCredits();
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { cancellingId.value = ''; }
}

/* ---------- columns (tổng bề rộng = scroll.x, vừa khung 1440px) ---------- */
const leaveColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 160 },
  { title: tx('Buổi / Lớp xin nghỉ', 'Session / Class'), key: 'session', width: 210 },
  { title: tx('Ngày nghỉ', 'Leave dates'), key: 'dates', width: 170 },
  { title: tx('Lý do / Ghi chú duyệt', 'Reason / Review note'), key: 'reason', width: 220 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 115 },
  { title: tx('Gửi lúc', 'Submitted'), key: 'creationTime', width: 145 },
  { title: t('actions'), key: 'actions', width: 190, fixed: 'right' as const },
]); // tổng 1210
const creditColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 160 },
  { title: tx('Buổi vắng gốc', 'Missed session'), key: 'source', width: 200 },
  { title: tx('Lý do', 'Reason'), key: 'reason', width: 190 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 135 },
  { title: tx('Hết hạn credit', 'Credit expires'), key: 'expiresAt', width: 130 },
  { title: tx('Buổi học bù đã đặt', 'Booked makeup'), key: 'used', width: 215 },
  { title: t('actions'), key: 'actions', width: 190, fixed: 'right' as const },
]); // tổng 1220
const slotColumns = computed(() => [
  { title: tx('Ngày / Giờ', 'Date / Time'), key: 'when', width: 150 },
  { title: tx('Lớp / Khóa', 'Class / Course'), key: 'class', width: 190 },
  { title: tx('Giáo viên / Phòng', 'Teacher / Room'), key: 'teacher', width: 170 },
  { title: tx('Chủ đề', 'Topic'), key: 'topic', width: 160 },
  { title: tx('Chỗ còn', 'Seats left'), key: 'seats', width: 95 },
  { title: t('actions'), key: 'actions', width: 115, fixed: 'right' as const },
]); // tổng 880, drawer 960
const leaveStatusOptions = computed(() => [
  { value: 'Pending', label: tx('Chờ duyệt', 'Pending') },
  { value: 'Approved', label: tx('Đã duyệt', 'Approved') },
  { value: 'Rejected', label: tx('Từ chối', 'Rejected') },
  { value: 'Cancelled', label: tx('Đã hủy', 'Cancelled') },
  { value: '', label: tx('Tất cả trạng thái', 'All statuses') },
]);
const creditStatusOptions = computed(() => [
  { value: '', label: tx('Tất cả trạng thái credit', 'All credit statuses') },
  ...Object.keys(CREDIT_META).map((s) => ({ value: s, label: creditLabel(s) })),
]);
const slotDaysOptions = computed(() => [7, 14, 30].map((d) => ({
  value: d, label: tx(`${d} ngày tới`, `Next ${d} days`),
})));
</script>

<template>
  <Spin :spinning="loading">
    <Row :gutter="[12, 12]">
      <Col v-for="k in kpis" :key="k.title" :xs="24" :md="8">
        <Card size="small">
          <Statistic :title="k.title" :value="k.value"
            :value-style="k.color ? { color: k.color } : undefined" />
        </Card>
      </Col>
    </Row>

    <h3 style="margin: 20px 0 12px">{{ tx('Đơn xin nghỉ của phụ huynh', 'Parent leave requests') }}</h3>
    <Space wrap style="margin-bottom: 12px">
      <Select v-model:value="leaveStatus" :options="leaveStatusOptions" style="width: 210px"
        @change="onLeaveStatusChange" />
      <Button @click="load">{{ t('refresh') }}</Button>
    </Space>
    <Alert v-if="leaveError" type="error" show-icon :message="leaveError">
      <template #action>
        <Button size="small" @click="loadLeaves">{{ t('retry') }}</Button>
      </template>
    </Alert>
    <Table v-else :data-source="leaves" :columns="leaveColumns" size="small" row-key="id"
      :scroll="{ x: 1210 }"
      :pagination="{ current: leavePage, pageSize: LEAVE_PAGE_SIZE, total: leaveTotal,
        showTotal: (total: number) => `${t('total')}: ${total}`, onChange: onLeavePageChange }">
      <template #emptyText>
        <Empty :description="leaveStatus === 'Pending'
          ? tx('Không có đơn xin nghỉ nào đang chờ duyệt. Tốt lắm!', 'No leave requests waiting for review.')
          : tx('Chưa có đơn xin nghỉ nào ở trạng thái này.', 'No leave requests in this status.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'student'">
          <strong>{{ record.studentName || '—' }}</strong>
        </template>
        <template v-else-if="column.key === 'session'">
          <div>{{ record.className || '—' }}</div>
          <div style="color: #888; font-size: 12px">
            {{ fmtDate(record.sessionDate) }}<span v-if="record.sessionTopic"> · {{ record.sessionTopic }}</span>
          </div>
        </template>
        <template v-else-if="column.key === 'dates'">
          <div>{{ fmtDate(record.fromDate) }}</div>
          <div v-if="record.toDate && record.toDate !== record.fromDate" style="color: #888; font-size: 12px">
            → {{ fmtDate(record.toDate) }}
          </div>
        </template>
        <template v-else-if="column.key === 'reason'">
          <div>{{ record.reason || '—' }}</div>
          <div v-if="record.reviewNote" style="color: #888; font-size: 12px">
            {{ tx('Ghi chú duyệt', 'Review note') }}: {{ record.reviewNote }}
          </div>
        </template>
        <template v-else-if="column.key === 'status'">
          <Tag :color="LEAVE_META[record.status]?.color ?? 'default'">{{ leaveLabel(record.status) }}</Tag>
        </template>
        <template v-else-if="column.key === 'creationTime'">{{ fmtDateTime(record.creationTime) }}</template>
        <template v-else-if="column.key === 'actions'">
          <Space v-if="record.status === 'Pending'">
            <Button size="small" type="primary"
              @click="openReview(record as EcLeaveRequest, 'Approved')">
              {{ tx('Duyệt', 'Approve') }}
            </Button>
            <Button size="small" danger
              @click="openReview(record as EcLeaveRequest, 'Rejected')">
              {{ tx('Từ chối', 'Reject') }}
            </Button>
          </Space>
          <span v-else style="color: #888; font-size: 12px">—</span>
        </template>
      </template>
    </Table>

    <h3 style="margin: 24px 0 12px">{{ tx('Credit học bù', 'Makeup credits') }}</h3>
    <Space wrap style="margin-bottom: 12px">
      <Select v-model:value="creditStatus" :options="creditStatusOptions" style="width: 230px" />
      <Input v-model:value="creditSearch" allow-clear style="width: 260px"
        :placeholder="tx('Tìm theo tên học viên…', 'Search student name…')" />
    </Space>
    <Alert v-if="creditError" type="error" show-icon :message="creditError">
      <template #action>
        <Button size="small" @click="loadCredits">{{ t('retry') }}</Button>
      </template>
    </Alert>
    <Table v-else :data-source="filteredCredits" :columns="creditColumns" size="small" row-key="id"
      :scroll="{ x: 1220 }"
      :pagination="{ pageSize: 20, showTotal: (total: number) => `${t('total')}: ${total}` }">
      <template #emptyText>
        <Empty :description="tx(
          'Chưa có credit học bù nào. Credit được cấp khi đơn xin nghỉ được duyệt hoặc học viên vắng có phép.',
          'No makeup credits yet. Credits are granted when a leave request is approved.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'student'">
          <strong>{{ record.studentName || '—' }}</strong>
        </template>
        <template v-else-if="column.key === 'source'">
          <div>{{ record.sourceClassName || '—' }}</div>
          <div style="color: #888; font-size: 12px">{{ fmtDate(record.sourceSessionDate) }}</div>
        </template>
        <template v-else-if="column.key === 'reason'">{{ record.reason || '—' }}</template>
        <template v-else-if="column.key === 'status'">
          <Tag :color="CREDIT_META[record.status]?.color ?? 'default'">{{ creditLabel(record.status) }}</Tag>
        </template>
        <template v-else-if="column.key === 'expiresAt'">{{ fmtDate(record.expiresAt) }}</template>
        <template v-else-if="column.key === 'used'">
          <template v-if="record.usedSessionDate || record.usedClassName">
            <div>{{ record.usedClassName || '—' }}</div>
            <div style="color: #888; font-size: 12px">
              {{ fmtDate(record.usedSessionDate) }}
              {{ fmtRange(record.usedSessionStartMinutes, record.usedSessionEndMinutes) }}
            </div>
          </template>
          <span v-else style="color: #888; font-size: 12px">
            {{ record.status === 'Available' ? tx('Chưa chọn slot', 'No slot chosen yet') : '—' }}
          </span>
        </template>
        <template v-else-if="column.key === 'actions'">
          <Button v-if="record.status === 'Available'" size="small" type="primary"
            @click="openSlots(record as EcMakeupCredit)">
            {{ tx('Chọn slot', 'Choose slot') }}
          </Button>
          <Popconfirm v-else-if="record.status === 'Booked'"
            :title="tx('Hủy đặt học bù này? Credit sẽ được trả lại để chọn slot khác.',
              'Cancel this makeup booking? The credit will be returned.')"
            :ok-text="tx('Hủy đặt', 'Cancel booking')" :cancel-text="tx('Giữ nguyên', 'Keep it')"
            @confirm="cancelBooking(record as EcMakeupCredit)">
            <Button size="small" danger :loading="cancellingId === record.id">
              {{ tx('Hủy đặt', 'Cancel booking') }}
            </Button>
          </Popconfirm>
          <span v-else style="color: #888; font-size: 12px">—</span>
        </template>
      </template>
    </Table>

    <Modal v-model:open="reviewOpen" width="560px" :confirm-loading="reviewSaving"
      :title="reviewDecision === 'Approved'
        ? tx('Xác nhận duyệt đơn xin nghỉ', 'Confirm leave approval')
        : tx('Xác nhận từ chối đơn xin nghỉ', 'Confirm leave rejection')"
      :ok-text="reviewDecision === 'Approved' ? tx('Duyệt đơn', 'Approve') : tx('Từ chối đơn', 'Reject')"
      :ok-button-props="{ danger: reviewDecision === 'Rejected' }"
      :cancel-text="t('cancel')" @ok="submitReview">
      <Alert v-if="reviewTarget" show-icon style="margin-bottom: 12px"
        :type="reviewDecision === 'Approved' ? 'success' : 'warning'"
        :message="`${reviewTarget.studentName ?? ''} — ${reviewTarget.className ?? ''} · ${fmtDate(reviewTarget.sessionDate ?? reviewTarget.fromDate)}`"
        :description="reviewDecision === 'Approved'
          ? tx('Duyệt xong buổi vắng được tính có phép và học viên được cấp credit học bù (nếu đủ điều kiện).',
            'The absence becomes excused and a makeup credit is granted if eligible.')
          : tx('Từ chối xong buổi học vẫn tính vắng không phép. Ghi chú sẽ gửi cho phụ huynh.',
            'The absence stays unexcused. Your note is sent to the parent.')" />
      <p v-if="reviewTarget?.reason" style="margin-bottom: 12px">
        {{ tx('Lý do xin nghỉ', 'Leave reason') }}: {{ reviewTarget.reason }}
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Ghi chú duyệt (gửi phụ huynh)', 'Review note (sent to parent)')"
          :required="reviewDecision === 'Rejected'">
          <Textarea v-model:value="reviewNote" :rows="3"
            :placeholder="reviewDecision === 'Approved'
              ? tx('VD: đã duyệt, bé chọn slot học bù trong app nhé…', 'E.g. approved, please pick a makeup slot in the app…')
              : tx('VD: đơn gửi quá sát giờ học, vui lòng liên hệ trung tâm…', 'E.g. submitted too close to class time…')" />
        </FormItem>
      </Form>
    </Modal>

    <Drawer v-model:open="slotOpen" width="960" :title="tx('Chọn slot học bù', 'Choose a makeup slot')">
      <Alert v-if="slotCredit" type="info" show-icon style="margin-bottom: 12px"
        :message="`${slotCredit.studentName ?? ''} — ${tx('vắng buổi', 'missed')} ${slotCredit.sourceClassName ?? ''} ${fmtDate(slotCredit.sourceSessionDate)}`"
        :description="tx('Đặt hộ học viên vào một buổi học cùng khóa còn chỗ trống. Học viên/phụ huynh cũng tự chọn được trong app.',
          'Book the student into a same-course session with free seats. Parents/students can also self-book in the app.')" />
      <Space wrap style="margin-bottom: 12px">
        <Select v-model:value="slotDays" :options="slotDaysOptions" style="width: 170px"
          @change="loadSlots" />
        <Button :loading="slotLoading" @click="loadSlots">{{ t('refresh') }}</Button>
      </Space>
      <Alert v-if="slotError" type="error" show-icon :message="slotError">
        <template #action>
          <Button size="small" @click="loadSlots">{{ t('retry') }}</Button>
        </template>
      </Alert>
      <Spin v-else :spinning="slotLoading">
        <Table :data-source="slots" :columns="slotColumns" size="small" row-key="sessionId"
          :scroll="{ x: 880 }" :pagination="{ pageSize: 10 }">
          <template #emptyText>
            <Empty :description="tx(
              'Chưa có slot học bù phù hợp còn chỗ trong khoảng ngày này. Thử mở rộng 30 ngày hoặc kiểm tra lịch lớp cùng khóa.',
              'No suitable makeup slots with free seats in this range. Try 30 days.')" />
          </template>
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'when'">
              <div><strong>{{ weekday(record.date) }} {{ fmtDate(record.date) }}</strong></div>
              <div style="color: #888; font-size: 12px">
                {{ fmtRange(record.startMinutes, record.endMinutes) }}
              </div>
            </template>
            <template v-else-if="column.key === 'class'">
              <div>{{ record.className || '—' }}</div>
              <div style="color: #888; font-size: 12px">{{ record.courseName || '' }}</div>
            </template>
            <template v-else-if="column.key === 'teacher'">
              <div>{{ record.teacherName || '—' }}</div>
              <div style="color: #888; font-size: 12px">
                {{ record.roomName ? `${tx('Phòng', 'Room')} ${record.roomName}` : '' }}
              </div>
            </template>
            <template v-else-if="column.key === 'topic'">{{ record.topic || '—' }}</template>
            <template v-else-if="column.key === 'seats'">
              <Tag :color="(record.remainingSeats ?? 0) > 0 ? 'green' : 'red'">
                {{ record.remainingSeats ?? 0 }}<span v-if="record.maxStudents">/{{ record.maxStudents }}</span>
              </Tag>
            </template>
            <template v-else-if="column.key === 'actions'">
              <Popconfirm :disabled="(record.remainingSeats ?? 0) <= 0"
                :title="tx(
                  `Đặt học bù cho ${slotCredit?.studentName ?? 'học viên'} vào ${record.className ?? ''} ${fmtDate(record.date)} ${fmtRange(record.startMinutes, record.endMinutes)}?`,
                  `Book makeup for ${slotCredit?.studentName ?? 'student'} in ${record.className ?? ''} ${fmtDate(record.date)} ${fmtRange(record.startMinutes, record.endMinutes)}?`)"
                :ok-text="tx('Đặt học bù', 'Book makeup')" :cancel-text="t('cancel')"
                @confirm="bookSlot(record as EcMakeupSlot)">
                <Button size="small" type="primary" :disabled="(record.remainingSeats ?? 0) <= 0"
                  :loading="bookingSessionId === record.sessionId">
                  {{ (record.remainingSeats ?? 0) > 0 ? tx('Đặt hộ', 'Book') : tx('Hết chỗ', 'Full') }}
                </Button>
              </Popconfirm>
            </template>
          </template>
        </Table>
      </Spin>
    </Drawer>
  </Spin>
</template>
