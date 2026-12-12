<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Nguy cơ bỏ học + việc chăm sóc (B8) — tab trong trang Báo cáo hiện có.
 * Contract: reports/at-risk/students | tasks (GET/POST/PUT) | tasks/generate.
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Checkbox, Col, Empty, Form, FormItem, Input, Modal,
  Popconfirm, Progress, Row, Select, Space, Spin, Statistic, Table, Tag,
  Textarea, message,
} from 'ant-design-vue';
import { useUserStore } from '@vben/stores';
import { ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type {
  EcAtRiskLevel, EcAtRiskStudent, EcAtRiskTask, EcAtRiskTaskPriority,
  EcAtRiskTaskStatus,
} from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
const userStore = useUserStore();
const currentUserId = computed(() => userStore.userInfo?.userId || '');
const currentUserName = computed(
  () => userStore.userInfo?.realName || userStore.userInfo?.username || '',
);

/* ---------- helpers ---------- */
const normLevel = (v?: string): EcAtRiskLevel => {
  const s = String(v ?? '').toLowerCase();
  return (['low', 'medium', 'high', 'critical'].includes(s) ? s : 'low') as EcAtRiskLevel;
};
const LEVEL_META: Record<EcAtRiskLevel, { color: string; bar: string; vi: string; en: string }> = {
  critical: { color: 'red', bar: '#cf1322', vi: 'Nguy cấp', en: 'Critical' },
  high: { color: 'orange', bar: '#d46b08', vi: 'Cao', en: 'High' },
  medium: { color: 'gold', bar: '#d4b106', vi: 'Trung bình', en: 'Medium' },
  low: { color: 'green', bar: '#389e0d', vi: 'Thấp', en: 'Low' },
};
const levelLabel = (v?: string) => tx(LEVEL_META[normLevel(v)].vi, LEVEL_META[normLevel(v)].en);
const PRIORITY_META: Record<string, { color: string; vi: string; en: string }> = {
  Low: { color: 'default', vi: 'Thấp', en: 'Low' },
  Normal: { color: 'blue', vi: 'Thường', en: 'Normal' },
  High: { color: 'orange', vi: 'Cao', en: 'High' },
  Urgent: { color: 'red', vi: 'Khẩn', en: 'Urgent' },
};
const STATUS_META: Record<string, { color: string; vi: string; en: string }> = {
  Open: { color: 'blue', vi: 'Chưa xử lý', en: 'Open' },
  InProgress: { color: 'processing', vi: 'Đang xử lý', en: 'In progress' },
  Done: { color: 'green', vi: 'Hoàn thành', en: 'Done' },
  Cancelled: { color: 'default', vi: 'Đã hủy', en: 'Cancelled' },
};
const priorityLabel = (v?: string) =>
  PRIORITY_META[v ?? ''] ? tx(PRIORITY_META[v ?? '']!.vi, PRIORITY_META[v ?? '']!.en) : v || '—';
const statusLabel = (v?: string) =>
  STATUS_META[v ?? ''] ? tx(STATUS_META[v ?? '']!.vi, STATUS_META[v ?? '']!.en) : v || '—';
const isOpenTask = (task: EcAtRiskTask) => task.status === 'Open' || task.status === 'InProgress';
const isOverdueTask = (task: EcAtRiskTask) =>
  isOpenTask(task) && !!task.dueAt && new Date(task.dueAt).getTime() < Date.now();
/** Tỷ lệ backend có thể thang 0–1 hoặc 0–100; chuẩn hóa về %. */
function pct(v?: number | null): string {
  if (v === undefined || v === null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v) <= 1 ? Number(v) * 100 : Number(v);
  return `${Math.round(n * 10) / 10}%`;
}
const num = (v?: number | null) =>
  v === undefined || v === null || !Number.isFinite(Number(v)) ? '—' : String(v);
function shortDateTime(v?: string) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}
const REASON_CODE_META: Record<string, { vi: string; en: string }> = {
  'overdue-tuition': { vi: 'Học phí quá hạn', en: 'Overdue tuition' },
  'absent-30d': { vi: 'Vắng nhiều', en: 'Absent often' },
  'never-practiced': { vi: 'Chưa luyện tập', en: 'Never practiced' },
  'attendance-rate-low': { vi: 'Chuyên cần thấp', en: 'Low attendance' },
  'low-remaining-sessions': { vi: 'Sắp hết buổi', en: 'Few sessions left' },
  'homework-missing': { vi: 'Thiếu bài tập', en: 'Missing homework' },
  'mastery-low': { vi: 'Mastery thấp', en: 'Low mastery' },
  'inactive-learning': { vi: 'Lâu không luyện tập', en: 'Inactive learning' },
};
const reasonCodeLabel = (code: string) =>
  REASON_CODE_META[code] ? tx(REASON_CODE_META[code]!.vi, REASON_CODE_META[code]!.en) : code;
const reasonLabel = (r: { labelVi?: string; labelEn?: string; code: string }) =>
  (isEn.value ? r.labelEn || r.labelVi : r.labelVi || r.labelEn) || reasonCodeLabel(r.code);
const reasonColor = (points?: number) =>
  (points ?? 0) >= 25 ? 'red' : (points ?? 0) >= 15 ? 'orange' : 'default';

/* ---------- state ---------- */
const loading = ref(false);
const studentsError = ref('');
const tasksError = ref('');
const allStudents = ref<EcAtRiskStudent[]>([]); // snapshot không lọc cho KPI
const students = ref<EcAtRiskStudent[]>([]);
const allTasks = ref<EcAtRiskTask[]>([]); // snapshot không lọc cho KPI
const tasks = ref<EcAtRiskTask[]>([]);
const levelFilter = ref<string>('');
const search = ref('');
const taskStatus = ref<string>('');
const mineOnly = ref(false);
const taskStudent = ref<{ id: string; name: string } | null>(null);
const taskSection = ref<HTMLElement | null>(null);

const kpis = computed(() => [
  { title: tx('Học viên nguy cơ bỏ học', 'At-risk students'), value: allStudents.value.length, color: undefined },
  {
    title: tx('Nguy cấp (Critical)', 'Critical'),
    value: allStudents.value.filter((s) => normLevel(s.level) === 'critical').length,
    color: '#cf1322',
  },
  {
    title: tx('Cao (High)', 'High'),
    value: allStudents.value.filter((s) => normLevel(s.level) === 'high').length,
    color: '#d46b08',
  },
  { title: tx('Việc chăm sóc đang mở', 'Open care tasks'), value: allTasks.value.filter(isOpenTask).length, color: undefined },
  {
    title: tx('Việc quá hạn', 'Overdue tasks'),
    value: allTasks.value.filter(isOverdueTask).length,
    color: '#cf1322',
  },
]);

async function loadStudents() {
  const params: Record<string, any> = {};
  if (levelFilter.value) params.level = levelFilter.value;
  if (search.value.trim()) params.search = search.value.trim();
  try {
    studentsError.value = '';
    if (Object.keys(params).length === 0) {
      students.value = (await api.atRiskStudents()).items ?? [];
      allStudents.value = students.value;
    } else {
      const [filtered, all] = await Promise.all([
        api.atRiskStudents(params), api.atRiskStudents(),
      ]);
      students.value = filtered.items ?? [];
      allStudents.value = all.items ?? [];
    }
  } catch (e) {
    students.value = []; allStudents.value = [];
    studentsError.value = ecErrorMessage(e, t('error'));
  }
}
async function loadTasks() {
  const params: Record<string, any> = {};
  if (taskStatus.value) params.status = taskStatus.value;
  if (mineOnly.value) params.mineOnly = true;
  if (taskStudent.value) params.studentId = taskStudent.value.id;
  try {
    tasksError.value = '';
    if (Object.keys(params).length === 0) {
      tasks.value = (await api.atRiskTasks()).items ?? [];
      allTasks.value = tasks.value;
    } else {
      const [filtered, all] = await Promise.all([api.atRiskTasks(params), api.atRiskTasks()]);
      tasks.value = filtered.items ?? [];
      allTasks.value = all.items ?? [];
    }
  } catch (e) {
    tasks.value = []; allTasks.value = [];
    tasksError.value = ecErrorMessage(e, t('error'));
  }
}
async function load() {
  loading.value = true;
  await Promise.all([loadStudents(), loadTasks()]);
  loading.value = false;
}
onMounted(load);

let searchTimer: ReturnType<typeof setTimeout> | undefined;
function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadStudents, 400);
}
function viewStudentTasks(s: EcAtRiskStudent) {
  taskStudent.value = { id: s.studentId, name: s.fullName || s.studentCode || s.studentId };
  loadTasks();
  taskSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function clearTaskStudent() {
  taskStudent.value = null;
  loadTasks();
}

/* ---------- giao việc ---------- */
const assignOpen = ref(false);
const assignSaving = ref(false);
const assignStudent = ref<EcAtRiskStudent | null>(null);
const assignForm = reactive({
  title: '', assigneeName: '', assignToMe: false,
  dueAt: '', priority: 'High' as EcAtRiskTaskPriority, note: '',
});
function localInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function openAssign(s: EcAtRiskStudent) {
  assignStudent.value = s;
  const level = normLevel(s.level);
  assignForm.title = tx(
    `Chăm sóc học viên nguy cơ bỏ học — ${s.fullName ?? ''}`.trim(),
    `At-risk student care — ${s.fullName ?? ''}`.trim(),
  );
  assignForm.assigneeName = '';
  assignForm.assignToMe = false;
  assignForm.dueAt = localInputValue(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));
  assignForm.priority = level === 'critical' ? 'Urgent'
    : level === 'high' ? 'High' : level === 'medium' ? 'Normal' : 'Low';
  assignForm.note = '';
  assignOpen.value = true;
}
async function submitAssign() {
  if (!assignStudent.value) return;
  assignSaving.value = true;
  try {
    const task = await api.createAtRiskTask({
      studentId: assignStudent.value.studentId,
      title: assignForm.title.trim() || undefined,
      assigneeUserId: assignForm.assignToMe && currentUserId.value
        ? currentUserId.value : undefined,
      assigneeName: assignForm.assigneeName.trim()
        || (assignForm.assignToMe ? currentUserName.value || undefined : undefined),
      dueAt: assignForm.dueAt ? new Date(assignForm.dueAt).toISOString() : undefined,
      priority: assignForm.priority,
      note: assignForm.note.trim() || undefined,
    });
    if (task.alreadyExisted) {
      message.info(tx(
        'Học viên đã có việc chăm sóc đang mở, không tạo trùng.',
        'This student already has an open care task; no duplicate created.',
      ));
    } else {
      message.success(tx('Đã giao việc chăm sóc.', 'Care task assigned.'));
    }
    assignOpen.value = false;
    await load();
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { assignSaving.value = false; }
}

/* ---------- tạo việc tự động ---------- */
const generating = ref(false);
async function generateTasks() {
  generating.value = true;
  try {
    const res = await api.generateAtRiskTasks('high');
    message.success(tx(
      `Đã tạo ${res.createdCount ?? 0} việc chăm sóc, bỏ qua ${res.skippedCount ?? 0} (đã có việc đang mở).`,
      `Created ${res.createdCount ?? 0} care tasks, skipped ${res.skippedCount ?? 0} (already open).`,
    ));
    await load();
  } catch (e) {
    message.error(ecErrorMessage(e));
  } finally { generating.value = false; }
}

/* ---------- xử lý việc ---------- */
const taskBusyId = ref('');
async function updateTask(task: EcAtRiskTask, data: Parameters<typeof api.updateAtRiskTask>[1],
  successVi: string, successEn: string) {
  taskBusyId.value = task.id;
  try {
    await api.updateAtRiskTask(task.id, data);
    message.success(tx(successVi, successEn));
    await load();
    return true;
  } catch (e) {
    message.error(ecErrorMessage(e));
    return false;
  } finally { taskBusyId.value = ''; }
}
const startTask = (task: EcAtRiskTask) =>
  updateTask(task, { status: 'InProgress' as EcAtRiskTaskStatus },
    'Đã bắt đầu xử lý việc chăm sóc.', 'Care task started.');
const cancelTask = (task: EcAtRiskTask) =>
  updateTask(task, { status: 'Cancelled' as EcAtRiskTaskStatus },
    'Đã hủy việc chăm sóc.', 'Care task cancelled.');

const completeOpen = ref(false);
const completeTask = ref<EcAtRiskTask | null>(null);
const outcome = ref('');
function openComplete(task: EcAtRiskTask) {
  completeTask.value = task;
  outcome.value = task.outcome ?? '';
  completeOpen.value = true;
}
async function submitComplete() {
  if (!completeTask.value) return;
  if (!outcome.value.trim()) {
    message.warning(tx('Vui lòng nhập kết quả chăm sóc.', 'Please enter the care outcome.'));
    return;
  }
  const ok = await updateTask(completeTask.value,
    { status: 'Done', outcome: outcome.value.trim() },
    'Đã hoàn thành việc chăm sóc.', 'Care task completed.');
  if (ok) completeOpen.value = false;
}

/* ---------- columns ---------- */
/* Tổng bề rộng cột = scroll.x, vừa khung 1440px; cột phụ gộp 2 dòng. */
const studentColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 175 },
  { title: tx('Điểm rủi ro', 'Risk score'), key: 'score', width: 125 },
  { title: tx('Lý do', 'Reasons'), key: 'reasons', width: 225 },
  { title: tx('Vắng / Chuyên cần 30 ngày', 'Absent / Attendance 30d'), key: 'attendance', width: 120 },
  { title: tx('Bài thiếu / Mastery TB', 'Missing homework / Avg mastery'), key: 'learning', width: 120 },
  { title: tx('Nợ / Quá hạn', 'Debt / Overdue'), key: 'debt', width: 145 },
  { title: tx('Buổi còn / Việc mở', 'Sessions left / Open tasks'), key: 'sessions', width: 110 },
  { title: tx('Luyện tập gần nhất', 'Last learning'), key: 'lastLearning', width: 125 },
  { title: t('actions'), key: 'actions', width: 175, fixed: 'right' as const },
]); // tổng 1320
const taskColumns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 155 },
  { title: tx('Việc chăm sóc', 'Care task'), key: 'title', width: 255 },
  { title: tx('Rủi ro', 'Risk'), key: 'risk', width: 115 },
  { title: tx('Ưu tiên', 'Priority'), key: 'priority', width: 95 },
  { title: tx('Người phụ trách', 'Assignee'), key: 'assignee', width: 135 },
  { title: tx('Hạn xử lý', 'Due'), key: 'dueAt', width: 145 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 115 },
  { title: t('actions'), key: 'actions', width: 225, fixed: 'right' as const },
]); // tổng 1240
const levelOptions = computed(() => [
  { value: '', label: tx('Tất cả mức rủi ro', 'All risk levels') },
  ...(['critical', 'high', 'medium', 'low'] as EcAtRiskLevel[]).map((l) => ({
    value: l, label: `${tx(LEVEL_META[l].vi, LEVEL_META[l].en)} (${l})`,
  })),
]);
const statusOptions = computed(() => [
  { value: '', label: tx('Tất cả trạng thái', 'All statuses') },
  ...Object.keys(STATUS_META).map((s) => ({
    value: s, label: tx(STATUS_META[s]!.vi, STATUS_META[s]!.en),
  })),
]);
const priorityOptions = computed(() => Object.keys(PRIORITY_META).map((p) => ({
  value: p, label: tx(PRIORITY_META[p]!.vi, PRIORITY_META[p]!.en),
})));
</script>

<template>
  <Spin :spinning="loading">
    <Row :gutter="[12, 12]">
      <Col v-for="k in kpis" :key="k.title" :xs="12" :md="8" :xl="4" style="flex: 1">
        <Card size="small">
          <Statistic :title="k.title" :value="k.value"
            :value-style="k.color ? { color: k.color } : undefined" />
        </Card>
      </Col>
    </Row>

    <Space wrap style="margin: 16px 0 12px">
      <Select v-model:value="levelFilter" :options="levelOptions" style="width: 200px"
        @change="loadStudents" />
      <Input v-model:value="search" allow-clear style="width: 260px"
        :placeholder="tx('Tìm theo tên / mã học viên…', 'Search name / student code…')"
        @input="onSearchInput" @press-enter="loadStudents" />
      <Button type="primary" :loading="generating" @click="generateTasks">
        {{ tx('Tạo việc tự động (High+)', 'Auto-create tasks (High+)') }}
      </Button>
      <Button @click="load">{{ t('refresh') }}</Button>
    </Space>

    <Alert v-if="studentsError" type="error" show-icon :message="studentsError">
      <template #action>
        <Button size="small" @click="loadStudents">{{ t('retry') }}</Button>
      </template>
    </Alert>
    <Table v-else :data-source="students" :columns="studentColumns" size="small"
      row-key="studentId" :scroll="{ x: 1320 }"
      :pagination="{ pageSize: 20, showTotal: (total: number) => `${t('total')}: ${total}` }">
      <template #emptyText>
        <Empty :description="tx(
          'Chưa có học viên nguy cơ bỏ học — hoặc chưa có dữ liệu điểm danh/học phí để tính rủi ro.',
          'No at-risk students yet — or no attendance/tuition data to score risk.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'student'">
          <div><strong>{{ record.fullName || '—' }}</strong></div>
          <div style="color: #888; font-size: 12px">
            {{ record.studentCode || '' }}
            <span v-if="record.classNames?.length">· {{ record.classNames.join(', ') }}</span>
          </div>
        </template>
        <template v-else-if="column.key === 'score'">
          <Space>
            <strong>{{ num(record.score) }}</strong>
            <Tag :color="LEVEL_META[normLevel(record.level)].color">
              {{ levelLabel(record.level) }}
            </Tag>
          </Space>
          <Progress :percent="Math.min(100, Math.max(0, Number(record.score) || 0))"
            :stroke-color="LEVEL_META[normLevel(record.level)].bar"
            :show-info="false" size="small" />
        </template>
        <template v-else-if="column.key === 'reasons'">
          <Space v-if="record.reasons?.length" wrap :size="[4, 4]">
            <Tag v-for="r in record.reasons" :key="r.code" :color="reasonColor(r.points)">
              {{ reasonLabel(r) }}<span v-if="r.points"> (+{{ r.points }})</span>
            </Tag>
          </Space>
          <span v-else>—</span>
        </template>
        <template v-else-if="column.key === 'attendance'">
          <div>{{ tx('Vắng', 'Absent') }}: <strong>{{ num(record.absent30) }}</strong></div>
          <div style="color: #888; font-size: 12px">
            {{ tx('Chuyên cần', 'Attendance') }}: {{ pct(record.attendanceRate30) }}
          </div>
        </template>
        <template v-else-if="column.key === 'learning'">
          <div>{{ tx('Bài thiếu', 'Missing') }}: <strong>{{ num(record.homeworkMissing) }}</strong></div>
          <div style="color: #888; font-size: 12px">Mastery: {{ pct(record.masteryAvg) }}</div>
        </template>
        <template v-else-if="column.key === 'debt'">
          <div>{{ formatMoney(record.outstandingAmount ?? 0) }}</div>
          <div v-if="(record.overdueAmount ?? 0) > 0" style="color: #cf1322; font-size: 12px">
            {{ tx('Quá hạn', 'Overdue') }}: {{ formatMoney(record.overdueAmount) }}
          </div>
        </template>
        <template v-else-if="column.key === 'sessions'">
          <div>{{ tx('Còn', 'Left') }}: <strong>{{ num(record.remainingSessions) }}</strong>
            {{ tx('buổi', 'sessions') }}</div>
          <div style="color: #888; font-size: 12px">
            {{ tx('Việc mở', 'Open tasks') }}:
            <Tag v-if="(record.openTaskCount ?? 0) > 0" color="blue">{{ record.openTaskCount }}</Tag>
            <span v-else>0</span>
          </div>
        </template>
        <template v-else-if="column.key === 'lastLearning'">
          {{ shortDateTime(record.lastLearningAt) }}
        </template>
        <template v-else-if="column.key === 'actions'">
          <Space>
            <Button size="small" type="primary" @click="openAssign(record as EcAtRiskStudent)">
              {{ tx('Giao việc', 'Assign task') }}
            </Button>
            <Button size="small" @click="viewStudentTasks(record as EcAtRiskStudent)">
              {{ tx('Xem việc', 'View tasks') }}
            </Button>
          </Space>
        </template>
      </template>
    </Table>

    <div ref="taskSection" style="margin-top: 24px">
      <h3 style="margin-bottom: 12px">
        {{ tx('Việc chăm sóc học viên', 'Student care tasks') }}
      </h3>
      <Space wrap style="margin-bottom: 12px">
        <Select v-model:value="taskStatus" :options="statusOptions" style="width: 200px"
          @change="loadTasks" />
        <Checkbox v-model:checked="mineOnly" @change="loadTasks">
          {{ tx('Việc của tôi', 'My tasks') }}
        </Checkbox>
        <Tag v-if="taskStudent" color="blue" closable @close="clearTaskStudent">
          {{ tx('Học viên', 'Student') }}: {{ taskStudent.name }}
        </Tag>
      </Space>

      <Alert v-if="tasksError" type="error" show-icon :message="tasksError">
        <template #action>
          <Button size="small" @click="loadTasks">{{ t('retry') }}</Button>
        </template>
      </Alert>
      <Table v-else :data-source="tasks" :columns="taskColumns" size="small" row-key="id"
        :scroll="{ x: 1240 }"
        :pagination="{ pageSize: 20, showTotal: (total: number) => `${t('total')}: ${total}` }"
        :row-class-name="(record: EcAtRiskTask) => (isOverdueTask(record as EcAtRiskTask) ? 'ec-at-risk-overdue' : '')">
        <template #emptyText>
          <Empty :description="tx(
            'Chưa có việc chăm sóc nào. Giao việc từ danh sách trên hoặc bấm “Tạo việc tự động (High+)”.',
            'No care tasks yet. Assign one above or use “Auto-create tasks (High+)”.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'student'">
            <div><strong>{{ record.studentName || '—' }}</strong></div>
            <div style="color: #888; font-size: 12px">{{ record.studentCode || '' }}</div>
          </template>
          <template v-else-if="column.key === 'title'">
            <div>{{ record.title || '—' }}</div>
            <Space v-if="record.reasonCodes?.length" wrap :size="[4, 4]">
              <Tag v-for="code in record.reasonCodes" :key="code">{{ reasonCodeLabel(code) }}</Tag>
            </Space>
            <div v-if="record.outcome" style="color: #389e0d; font-size: 12px">
              {{ tx('Kết quả', 'Outcome') }}: {{ record.outcome }}
            </div>
          </template>
          <template v-else-if="column.key === 'risk'">
            <Space>
              <strong>{{ num(record.riskScore) }}</strong>
              <Tag :color="LEVEL_META[normLevel(record.riskLevel)].color">
                {{ levelLabel(record.riskLevel) }}
              </Tag>
            </Space>
          </template>
          <template v-else-if="column.key === 'priority'">
            <Tag :color="PRIORITY_META[record.priority ?? '']?.color ?? 'default'">
              {{ priorityLabel(record.priority) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'assignee'">
            {{ record.assigneeName || '—' }}
          </template>
          <template v-else-if="column.key === 'dueAt'">
            <span :style="isOverdueTask(record as EcAtRiskTask) ? { color: '#cf1322', fontWeight: 600 } : undefined">
              {{ shortDateTime(record.dueAt) }}
            </span>
            <Tag v-if="isOverdueTask(record as EcAtRiskTask)" color="red">
              {{ tx('Quá hạn', 'Overdue') }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag :color="STATUS_META[record.status ?? '']?.color ?? 'default'">
              {{ statusLabel(record.status) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space v-if="isOpenTask(record as EcAtRiskTask)">
              <Button v-if="record.status === 'Open'" size="small"
                :loading="taskBusyId === record.id" @click="startTask(record as EcAtRiskTask)">
                {{ tx('Bắt đầu', 'Start') }}
              </Button>
              <Button size="small" type="primary" @click="openComplete(record as EcAtRiskTask)">
                {{ tx('Hoàn thành', 'Complete') }}
              </Button>
              <Popconfirm :title="tx('Hủy việc chăm sóc này?', 'Cancel this care task?')"
                :ok-text="tx('Hủy việc', 'Cancel task')" :cancel-text="t('cancel')"
                @confirm="cancelTask(record as EcAtRiskTask)">
                <Button size="small" danger :loading="taskBusyId === record.id">
                  {{ tx('Hủy', 'Cancel') }}
                </Button>
              </Popconfirm>
            </Space>
            <span v-else style="color: #888; font-size: 12px">
              {{ record.completedAt ? shortDateTime(record.completedAt) : '—' }}
            </span>
          </template>
        </template>
      </Table>
    </div>

    <Modal v-model:open="assignOpen" :confirm-loading="assignSaving" width="560px"
      :title="tx('Giao việc chăm sóc', 'Assign care task')"
      :ok-text="tx('Giao việc', 'Assign')" :cancel-text="t('cancel')" @ok="submitAssign">
      <Form layout="vertical">
        <FormItem :label="tx('Học viên', 'Student')">
          <Input :value="`${assignStudent?.fullName ?? ''} ${assignStudent?.studentCode ? `(${assignStudent.studentCode})` : ''}`" disabled />
        </FormItem>
        <FormItem :label="tx('Tiêu đề việc', 'Task title')">
          <Input v-model:value="assignForm.title" />
        </FormItem>
        <FormItem :label="tx('Người phụ trách', 'Assignee')">
          <Input v-model:value="assignForm.assigneeName"
            :placeholder="tx('Nhập tên người phụ trách…', 'Enter assignee name…')" />
          <Checkbox v-model:checked="assignForm.assignToMe" :disabled="!currentUserId"
            style="margin-top: 8px">
            {{ tx('Gán cho tôi', 'Assign to me') }}
            <span v-if="currentUserName">({{ currentUserName }})</span>
          </Checkbox>
        </FormItem>
        <Row :gutter="12">
          <Col :span="12">
            <FormItem :label="tx('Hạn xử lý', 'Due date')">
              <Input v-model:value="assignForm.dueAt" type="datetime-local" />
            </FormItem>
          </Col>
          <Col :span="12">
            <FormItem :label="tx('Ưu tiên', 'Priority')">
              <Select v-model:value="assignForm.priority" :options="priorityOptions"
                style="width: 100%" />
            </FormItem>
          </Col>
        </Row>
        <FormItem :label="tx('Ghi chú', 'Note')">
          <Textarea v-model:value="assignForm.note" :rows="3"
            :placeholder="tx('VD: gọi phụ huynh, hẹn gặp giáo viên chủ nhiệm…',
              'E.g. call parents, meet homeroom teacher…')" />
        </FormItem>
      </Form>
    </Modal>

    <Modal v-model:open="completeOpen" width="520px"
      :title="tx('Hoàn thành việc chăm sóc', 'Complete care task')"
      :ok-text="tx('Hoàn thành', 'Complete')" :cancel-text="t('cancel')"
      :confirm-loading="!!taskBusyId" @ok="submitComplete">
      <p v-if="completeTask">
        <strong>{{ completeTask.studentName }}</strong> — {{ completeTask.title }}
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Kết quả chăm sóc', 'Care outcome')" required>
          <Textarea v-model:value="outcome" :rows="4"
            :placeholder="tx('VD: phụ huynh xác nhận cho con đi học đều, đóng học phí ngày…',
              'E.g. parents confirmed regular attendance, tuition paid on…')" />
        </FormItem>
      </Form>
    </Modal>
  </Spin>
</template>

<style scoped>
:deep(.ec-at-risk-overdue > td) {
  background: #fff1f0;
}
</style>
