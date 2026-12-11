<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Input, InputNumber, Modal,
  Progress, Radio, RadioGroup, Row, Select, Space, Spin, Statistic, TabPane,
  Table, Tabs, Tag, Textarea, message,
} from 'ant-design-vue';
import { ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcRenewalBucket, EcRenewalCandidate, EcRenewalReport } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const loading = ref(false);
const error = ref('');
const reportError = ref('');
const candidates = ref<EcRenewalCandidate[]>([]);
const report = ref<EcRenewalReport | null>(null);
const branches = ref<{ label: string; value: string }[]>([]);

const filters = reactive({ bucket: '' as string, withinDays: 30, branchId: undefined as string | undefined, search: '' });

const bucketMeta: Record<EcRenewalBucket, { color: string; vi: string; en: string }> = {
  overdue: { color: 'red', vi: 'Đã quá hạn', en: 'Overdue' },
  d7: { color: 'volcano', vi: 'Hết hạn ≤ 7 ngày', en: 'Expires ≤ 7 days' },
  d14: { color: 'gold', vi: 'Hết hạn ≤ 14 ngày', en: 'Expires ≤ 14 days' },
  d30: { color: 'blue', vi: 'Sắp hết hạn / sắp hết buổi', en: 'Ending soon / low sessions' },
};
function bucketOf(r: EcRenewalCandidate): EcRenewalBucket {
  if (r.bucket && bucketMeta[r.bucket]) return r.bucket;
  const d = r.daysRemaining ?? 999;
  return d < 0 ? 'overdue' : d <= 7 ? 'd7' : d <= 14 ? 'd14' : 'd30';
}
const sourceIdOf = (r: EcRenewalCandidate) =>
  r.id || (r.sourceType === 'membership' ? r.membershipId : r.classId) || '';
const shortDate = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN');
};
const rateText = (v?: number) => {
  if (v === undefined || v === null || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  return `${(n <= 1 ? n * 100 : n).toFixed(1).replace(/\.0$/, '')}%`;
};
const ratePercent = (v?: number) => {
  const n = Number(v ?? 0);
  return Math.min(100, Math.max(0, n <= 1 ? n * 100 : n));
};

const stats = computed(() => {
  const r = report.value;
  const count = (b: EcRenewalBucket) => candidates.value.filter((c) => bucketOf(c) === b).length;
  return [
    { key: 'total', title: tx('Tổng cần tái đăng ký', 'Total candidates'), value: r?.totalCandidates ?? candidates.value.length, color: undefined },
    { key: 'overdue', title: tx('Đã quá hạn', 'Overdue'), value: r?.overdue ?? count('overdue'), color: '#cf1322' },
    { key: 'due7', title: tx('Hết hạn ≤ 7 ngày', 'Due ≤ 7 days'), value: r?.due7 ?? count('d7'), color: '#d4380d' },
    { key: 'due14', title: tx('Hết hạn ≤ 14 ngày', 'Due ≤ 14 days'), value: r?.due14 ?? count('d14'), color: '#d48806' },
    { key: 'due30', title: tx('Sắp hết hạn / sắp hết buổi', 'Ending soon / low sessions'), value: r?.due30 ?? count('d30'), color: '#1677ff' },
    { key: 'withInvoice', title: tx('Đã tạo hóa đơn gia hạn', 'Renewal invoice created'), value: r?.withInvoice ?? candidates.value.filter((c) => c.hasRenewalInvoice).length, color: undefined },
    { key: 'rate', title: tx('Tỉ lệ tái đăng ký', 'Renewal rate'), value: rateText(r?.renewalRate), color: '#389e0d' },
  ];
});

const visible = computed(() => {
  const q = filters.search.trim().toLowerCase();
  if (!q) return candidates.value;
  return candidates.value.filter((c) =>
    [c.studentName, c.studentCode, c.guardianName, c.guardianPhone, c.className, c.planName]
      .some((v) => String(v ?? '').toLowerCase().includes(q)));
});

async function load() {
  loading.value = true; error.value = ''; reportError.value = '';
  const [cand, rep] = await Promise.allSettled([
    api.renewalCandidates({
      withinDays: filters.withinDays,
      bucket: filters.bucket || undefined,
      branchId: filters.branchId || undefined,
    }),
    api.renewalReport(),
  ]);
  if (cand.status === 'fulfilled') candidates.value = cand.value;
  else { candidates.value = []; error.value = ecErrorMessage(cand.reason, t('error')); }
  if (rep.status === 'fulfilled') report.value = rep.value;
  else { report.value = null; reportError.value = ecErrorMessage(rep.reason, t('error')); }
  loading.value = false;
}
async function loadBranches() {
  try {
    const res = await api.list('branches', { maxResultCount: 200 });
    branches.value = res.items.filter((b: any) => b.id).map((b: any) => ({ label: b.name ?? b.code ?? b.id, value: b.id }));
  } catch { branches.value = []; }
}
onMounted(() => { load(); loadBranches(); });

/* ---- Tạo hóa đơn gia hạn 1 chạm ---- */
const invoiceOpen = ref(false);
const invoiceRow = ref<EcRenewalCandidate | null>(null);
const invoiceSaving = ref(false);
const invoiceForm = reactive({ amount: undefined as number | undefined, dueDays: 7, note: '' });
function openInvoice(row: EcRenewalCandidate) {
  invoiceRow.value = row;
  invoiceForm.amount = row.suggestedAmount;
  invoiceForm.dueDays = 7; invoiceForm.note = '';
  invoiceOpen.value = true;
}
async function submitInvoice() {
  const row = invoiceRow.value; if (!row) return;
  invoiceSaving.value = true;
  try {
    const res: any = await api.createRenewalInvoice(row.sourceType, sourceIdOf(row), {
      amount: invoiceForm.amount, dueDays: invoiceForm.dueDays,
      note: invoiceForm.note || undefined,
    });
    const inv = res?.invoice ?? res;
    const code = inv?.code ? ` ${inv.code}` : '';
    if (res?.created === false)
      message.info(tx(`Học viên đã có hóa đơn gia hạn${code}, không tạo trùng.`, `Renewal invoice${code} already exists.`));
    else
      message.success(tx(`Đã tạo hóa đơn gia hạn${code} (${formatMoney(inv?.amount ?? invoiceForm.amount)}).`,
        `Renewal invoice${code} created (${formatMoney(inv?.amount ?? invoiceForm.amount)}).`));
    invoiceOpen.value = false;
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { invoiceSaving.value = false; }
}

/* ---- Nhắc phụ huynh ---- */
const remindOpen = ref(false);
const remindRow = ref<EcRenewalCandidate | null>(null);
const remindSaving = ref(false);
const remindResult = ref<{ type: 'success' | 'warning'; text: string } | null>(null);
const remindForm = reactive({ channel: 'in-app' as 'in-app' | 'zalo', message: '' });
function openRemind(row: EcRenewalCandidate) {
  remindRow.value = row; remindResult.value = null;
  remindForm.channel = 'in-app'; remindForm.message = '';
  remindOpen.value = true;
}
async function submitRemind() {
  const row = remindRow.value; if (!row) return;
  remindSaving.value = true; remindResult.value = null;
  try {
    const res: any = await api.remindRenewal(row.sourceType, sourceIdOf(row), {
      channel: remindForm.channel, message: remindForm.message || undefined,
    });
    if (res?.status === 'queued-not-configured') {
      remindResult.value = {
        type: 'warning',
        text: tx('Zalo chưa được cấu hình tại trung tâm nên tin nhắn mới được xếp hàng chờ, chưa gửi tới phụ huynh. Vui lòng cấu hình Zalo OA trong phần Cấu hình, hoặc nhắc qua kênh trong ứng dụng.',
          'Zalo is not configured yet, so the message is only queued and has not reached the parent. Configure Zalo OA in Settings, or use the in-app channel.'),
      };
      message.warning(tx('Zalo chưa cấu hình — tin nhắn đang chờ gửi', 'Zalo not configured — message queued'));
    } else {
      message.success(tx('Đã gửi nhắc gia hạn tới phụ huynh.', 'Renewal reminder sent to the parent.'));
      remindOpen.value = false;
    }
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { remindSaving.value = false; }
}

const columns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 180 },
  { title: tx('Phụ huynh', 'Guardian'), key: 'guardian', width: 170 },
  { title: tx('Lớp / Gói', 'Class / Plan'), key: 'source', width: 190 },
  { title: tx('Giáo viên', 'Teacher'), key: 'teacher', width: 130 },
  { title: tx('Ngày hết hạn', 'End date'), key: 'endDate', width: 150 },
  { title: tx('Mức độ', 'Urgency'), key: 'bucket', width: 160 },
  { title: tx('Hóa đơn gia hạn', 'Renewal invoice'), key: 'invoice', width: 170 },
  { title: tx('Nhắc gần nhất', 'Last reminder'), key: 'lastReminderAt', width: 130 },
  { title: t('actions'), key: 'actions', width: 250, fixed: 'right' as const },
]);
const reportCols = computed(() => [
  { title: tx('Tên', 'Name'), dataIndex: 'name', key: 'name' },
  { title: tx('Tổng cần gia hạn', 'Candidates'), dataIndex: 'total', key: 'total', width: 150 },
  { title: tx('Đã tái đăng ký', 'Renewed'), dataIndex: 'renewed', key: 'renewed', width: 150 },
  { title: tx('Tỉ lệ', 'Rate'), key: 'rate', width: 220 },
]);
const invoiceStatusColor = (s?: string) => {
  const v = String(s ?? '').toLowerCase();
  if (/paid|completed|success/.test(v)) return 'green';
  if (/overdue|cancel|void/.test(v)) return 'red';
  if (/partial/.test(v)) return 'orange';
  return 'blue';
};
</script>

<template>
  <Card :title="t('renewals')" :bordered="false">
    <template #extra><Button @click="load">{{ t('refresh') }}</Button></template>
    <Spin :spinning="loading">
      <Row :gutter="[12, 12]">
        <Col v-for="s in stats" :key="s.key" :xs="12" :sm="8" :xl="3">
          <Card size="small">
            <Statistic :title="s.title" :value="s.value"
              :value-style="s.color ? { color: s.color } : undefined" />
          </Card>
        </Col>
      </Row>

      <Space wrap style="margin: 16px 0">
        <Select v-model:value="filters.bucket" style="width: 210px" @change="load"
          :options="[
            { label: tx('Tất cả mức độ', 'All urgency'), value: '' },
            ...Object.entries(bucketMeta).map(([value, m]) => ({ value, label: tx(m.vi, m.en) })),
          ]" />
        <Select v-model:value="filters.withinDays" style="width: 200px" @change="load"
          :options="[7, 14, 30, 60, 90].map((d) => ({ value: d, label: tx(`Hết hạn trong ${d} ngày tới`, `Expiring within ${d} days`) }))" />
        <Select v-if="branches.length" v-model:value="filters.branchId" allow-clear
          style="width: 200px" :placeholder="tx('Tất cả cơ sở', 'All branches')"
          :options="branches" @change="load" />
        <Input v-model:value="filters.search" allow-clear style="width: 260px"
          :placeholder="tx('Tìm tên/mã học viên, phụ huynh, SĐT…', 'Search student, guardian, phone…')" />
      </Space>

      <Alert v-if="error" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('Không tải được danh sách tái đăng ký', 'Failed to load renewal candidates')"
        :description="error">
        <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
      </Alert>

      <Table v-else :data-source="visible" :columns="columns" row-key="id" size="small"
        :scroll="{ x: 'max-content' }"
        :pagination="{ pageSize: 20, showTotal: (n: number) => `${t('total')}: ${n}` }">
        <template #emptyText>
          <Empty :description="tx('Không có học viên nào sắp hết hạn trong khoảng đã chọn. Tuyệt vời!', 'No students expiring in the selected range. Great!')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'student'">
            <div><strong>{{ record.studentName || '—' }}</strong></div>
            <div v-if="record.studentCode" style="color: #888">{{ record.studentCode }}</div>
          </template>
          <template v-else-if="column.key === 'guardian'">
            <div>{{ record.guardianName || '—' }}</div>
            <div v-if="record.guardianPhone" style="color: #888">{{ record.guardianPhone }}</div>
          </template>
          <template v-else-if="column.key === 'source'">
            <Tag :color="record.sourceType === 'membership' ? 'purple' : 'cyan'">
              {{ record.sourceType === 'membership' ? tx('Hội viên', 'Membership') : tx('Lớp học', 'Class') }}
            </Tag>
            <div>{{ record.className || record.planName || '—' }}</div>
            <div v-if="record.courseName" style="color: #888">{{ record.courseName }}</div>
          </template>
          <template v-else-if="column.key === 'teacher'">{{ record.teacherName || '—' }}</template>
          <template v-else-if="column.key === 'endDate'">
            <div>{{ shortDate(record.endDate) }}</div>
            <div style="color: #888">
              <template v-if="record.daysRemaining !== undefined && record.daysRemaining !== null">
                {{ record.daysRemaining < 0
                  ? tx(`Quá hạn ${Math.abs(record.daysRemaining)} ngày`, `${Math.abs(record.daysRemaining)} days overdue`)
                  : tx(`Còn ${record.daysRemaining} ngày`, `${record.daysRemaining} days left`) }}
              </template>
              <template v-if="record.remainingSessions !== undefined && record.remainingSessions !== null">
                · {{ tx(`còn ${record.remainingSessions} buổi`, `${record.remainingSessions} sessions left`) }}
              </template>
            </div>
          </template>
          <template v-else-if="column.key === 'bucket'">
            <Tag :color="bucketMeta[bucketOf(record as EcRenewalCandidate)].color">
              {{ tx(bucketMeta[bucketOf(record as EcRenewalCandidate)].vi, bucketMeta[bucketOf(record as EcRenewalCandidate)].en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'invoice'">
            <template v-if="record.hasRenewalInvoice">
              <div>{{ record.renewalInvoiceCode || tx('Đã tạo', 'Created') }}</div>
              <Tag v-if="record.renewalInvoiceStatus" :color="invoiceStatusColor(record.renewalInvoiceStatus)">
                {{ record.renewalInvoiceStatus }}
              </Tag>
            </template>
            <span v-else style="color: #888">{{ tx('Chưa tạo', 'Not created') }}</span>
          </template>
          <template v-else-if="column.key === 'lastReminderAt'">
            {{ record.lastReminderAt ? shortDate(record.lastReminderAt) : tx('Chưa nhắc', 'Never') }}
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space>
              <Button size="small" type="primary" v-access:code="['EnglishCenter.Renewals.Create']"
                @click="openInvoice(record as EcRenewalCandidate)">
                {{ record.hasRenewalInvoice ? tx('Xem hóa đơn gia hạn', 'Renewal invoice') : tx('Tạo hóa đơn gia hạn', 'Create renewal invoice') }}
              </Button>
              <Button size="small" v-access:code="['EnglishCenter.Renewals.Edit']" @click="openRemind(record as EcRenewalCandidate)">
                {{ tx('Nhắc phụ huynh', 'Remind parent') }}
              </Button>
            </Space>
          </template>
        </template>
      </Table>

      <Card size="small" style="margin-top: 16px"
        :title="tx('Báo cáo tỉ lệ tái đăng ký', 'Renewal rate report')">
        <Alert v-if="reportError" type="warning" show-icon
          :message="tx('Chưa tải được báo cáo tái đăng ký', 'Renewal report unavailable')"
          :description="reportError">
          <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
        </Alert>
        <Tabs v-else>
          <TabPane v-for="tab in [
            { key: 'byClass', tab: tx('Theo lớp', 'By class'), rows: report?.byClass },
            { key: 'byTeacher', tab: tx('Theo giáo viên', 'By teacher'), rows: report?.byTeacher },
            { key: 'byConsultant', tab: tx('Theo tư vấn', 'By consultant'), rows: report?.byConsultant },
          ]" :key="tab.key" :tab="tab.tab">
            <Table :data-source="tab.rows ?? []" :columns="reportCols" size="small"
              :pagination="false" :row-key="(r: any) => r.key ?? r.name">
              <template #emptyText><Empty :description="t('empty')" /></template>
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'rate'">
                  <Space>
                    <Progress :percent="ratePercent(record.rate)" size="small" style="width: 110px" />
                    <span>{{ rateText(record.rate) }}</span>
                  </Space>
                </template>
                <template v-else>{{ record[String(column.key)] ?? '—' }}</template>
              </template>
            </Table>
          </TabPane>
        </Tabs>
      </Card>
    </Spin>

    <Modal v-model:open="invoiceOpen" :confirm-loading="invoiceSaving"
      :title="tx('Tạo hóa đơn gia hạn', 'Create renewal invoice')"
      :ok-text="tx('Tạo hóa đơn', 'Create invoice')" :cancel-text="t('cancel')" @ok="submitInvoice">
      <Alert v-if="invoiceRow?.hasRenewalInvoice" type="info" show-icon style="margin-bottom: 12px"
        :message="tx(`Học viên đã có hóa đơn gia hạn ${invoiceRow.renewalInvoiceCode ?? ''} (${invoiceRow.renewalInvoiceStatus ?? ''}). Tạo lại sẽ không sinh hóa đơn trùng.`,
          `A renewal invoice ${invoiceRow.renewalInvoiceCode ?? ''} already exists; creating again will not duplicate it.`)" />
      <p v-if="invoiceRow">
        <strong>{{ invoiceRow.studentName }}</strong>
        — {{ invoiceRow.className || invoiceRow.planName || '' }}
        · {{ tx('hết hạn', 'expires') }} {{ shortDate(invoiceRow.endDate) }}
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Số tiền gia hạn (gợi ý theo gói hiện tại)', 'Renewal amount (suggested from current plan)')">
          <InputNumber v-model:value="invoiceForm.amount" style="width: 100%" :min="0"
            :formatter="(v: any) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')"
            :parser="(v: any) => v.replace(/\./g, '')" addon-after="₫" />
        </FormItem>
        <FormItem :label="tx('Hạn thanh toán (số ngày kể từ hôm nay)', 'Payment due in (days from today)')">
          <InputNumber v-model:value="invoiceForm.dueDays" style="width: 100%" :min="0" :max="365" />
        </FormItem>
        <FormItem :label="tx('Ghi chú', 'Note')">
          <Input v-model:value="invoiceForm.note"
            :placeholder="tx('VD: Ưu đãi tái đăng ký sớm 5%', 'E.g. 5% early-renewal discount')" />
        </FormItem>
      </Form>
    </Modal>

    <Modal v-model:open="remindOpen" :confirm-loading="remindSaving"
      :title="tx('Nhắc phụ huynh gia hạn', 'Remind parent to renew')"
      :ok-text="tx('Gửi nhắc', 'Send reminder')" :cancel-text="t('cancel')" @ok="submitRemind">
      <p v-if="remindRow">
        <strong>{{ remindRow.guardianName || tx('Phụ huynh', 'Guardian') }}</strong>
        <span v-if="remindRow.guardianPhone"> · {{ remindRow.guardianPhone }}</span>
        — {{ tx('học viên', 'student') }} <strong>{{ remindRow.studentName }}</strong>,
        {{ tx('hết hạn', 'expires') }} {{ shortDate(remindRow.endDate) }}
      </p>
      <Alert v-if="remindResult" :type="remindResult.type" show-icon
        style="margin-bottom: 12px" :message="remindResult.text" />
      <Form layout="vertical">
        <FormItem :label="tx('Kênh gửi', 'Channel')">
          <RadioGroup v-model:value="remindForm.channel">
            <Radio value="in-app">{{ tx('Trong ứng dụng', 'In-app') }}</Radio>
            <Radio value="zalo">Zalo</Radio>
          </RadioGroup>
        </FormItem>
        <FormItem :label="tx('Nội dung (để trống sẽ dùng mẫu mặc định của trung tâm)', 'Message (leave empty for the default template)')">
          <Textarea v-model:value="remindForm.message" :rows="4"
            :placeholder="tx('Kính gửi quý phụ huynh, khóa học của con sắp kết thúc…', 'Dear parent, your child\'s course is about to end…')" />
        </FormItem>
      </Form>
    </Modal>
  </Card>
</template>
