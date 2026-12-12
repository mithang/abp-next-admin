<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Báo cáo phụ huynh tuần/tháng (B7) — tab trong trang Báo cáo hiện có.
 * Contract: GET /api/english-center/parent/reports/periodic?period=week|month&studentId=
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Checkbox, Col, Descriptions, DescriptionsItem, Divider, Drawer,
  Empty, Input, Progress, Radio, RadioGroup, Row, Space, Spin, Statistic, Table, Tag,
  Textarea, message,
} from 'ant-design-vue';
import { displayValue, ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcParentPeriodicReport, EcParentReportPeriod } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const period = ref<EcParentReportPeriod>('week');
const loading = ref(false);
const error = ref('');
const items = ref<EcParentPeriodicReport[]>([]);
const search = ref('');
const onlyConcerns = ref(false);
const detail = ref<EcParentPeriodicReport | null>(null);
const detailOpen = ref(false);

/** rate backend thang 0–100 (PeriodicReportRules.Rate); mẫu = 0 thì chưa có dữ liệu. */
function pct(rate?: number | null, num?: number | null, den?: number | null): number | null {
  if (den !== undefined && den !== null && Number(den) <= 0) return null;
  if (rate !== undefined && rate !== null && Number.isFinite(Number(rate)))
    return Math.round(Number(rate) * 10) / 10;
  if (den && Number(den) > 0 && num !== undefined && num !== null)
    return Math.round((Number(num) / Number(den)) * 1000) / 10;
  return null;
}
const attendancePct = (r: EcParentPeriodicReport) => pct(
  r.attendance?.rate,
  (r.attendance?.present ?? 0) + (r.attendance?.late ?? 0) + (r.attendance?.online ?? 0),
  r.attendance?.total,
);
const homeworkPct = (r: EcParentPeriodicReport) =>
  pct(r.homework?.rate, r.homework?.submitted, r.homework?.total);
const correctPct = (r: EcParentPeriodicReport) =>
  pct(r.learning?.correctRate, r.learning?.correctCount, r.learning?.questionsAnswered);
const fmtPct = (v: number | null) => (v === null ? '—' : `${Number.isInteger(v) ? v : v.toFixed(1)}%`);
const pctColor = (v: number | null) =>
  v === null ? '#999' : v >= 90 ? '#389e0d' : v >= 75 ? '#1677ff' : v >= 60 ? '#d46b08' : '#cf1322';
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
const studentName = (r: EcParentPeriodicReport) => r.student?.fullName || '—';
const studentCode = (r: EcParentPeriodicReport) => r.student?.code || r.student?.studentCode || '';
const parentOf = (r: EcParentPeriodicReport) =>
  [r.student?.parentName || r.student?.guardianName, r.student?.parentPhone || r.student?.guardianPhone]
    .filter(Boolean).join(' · ');
const needsAttention = (r: EcParentPeriodicReport) =>
  (r.concernsVi?.length ?? 0) > 0 || (r.outstandingAmount ?? 0) > 0
  || ((attendancePct(r) ?? 100) < 75 && (r.attendance?.total ?? 0) > 0);

const periodRange = computed(() => {
  const first = items.value[0];
  return first ? `${shortDate(first.periodStart)} – ${shortDate(first.periodEnd)}` : '';
});
const visible = computed(() => {
  const q = search.value.trim().toLowerCase();
  return items.value.filter((r) =>
    (!onlyConcerns.value || needsAttention(r))
    && (!q || [studentName(r), studentCode(r), r.student?.className, parentOf(r)]
      .some((v) => String(v ?? '').toLowerCase().includes(q))));
});
function avg(values: (number | null)[]): number | null {
  const nums = values.filter((v): v is number => v !== null);
  return nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null;
}
const kpis = computed(() => [
  { title: tx('Học viên có báo cáo', 'Students with reports'), value: items.value.length, suffix: '' },
  { title: tx('Chuyên cần trung bình', 'Average attendance'), value: fmtPct(avg(items.value.map(attendancePct))), suffix: '' },
  { title: tx('Bài tập nộp trung bình', 'Average homework submitted'), value: fmtPct(avg(items.value.map(homeworkPct))), suffix: '' },
  {
    title: tx('Tổng công nợ còn lại', 'Total outstanding'),
    value: formatMoney(items.value.reduce((s, r) => s + (Number(r.outstandingAmount) || 0), 0)), suffix: '',
  },
  { title: tx('Học viên cần lưu ý', 'Students needing attention'), value: items.value.filter(needsAttention).length, suffix: '' },
]);

async function load() {
  loading.value = true; error.value = '';
  try {
    items.value = await api.parentPeriodicReports(period.value);
  } catch (e) {
    items.value = [];
    error.value = ecErrorMessage(e, t('error'));
  } finally { loading.value = false; }
}
function setPeriod(v: EcParentReportPeriod) {
  if (period.value === v) return;
  period.value = v;
  load();
}
onMounted(load);

function openDetail(r: EcParentPeriodicReport) {
  detail.value = r;
  detailOpen.value = true;
}

/** Nội dung gửi Zalo: ưu tiên shareTextVi của backend, thiếu thì ghép từ tóm tắt. */
function shareText(r: EcParentPeriodicReport): string {
  if (r.shareTextVi?.trim()) return r.shareTextVi;
  const lines = [
    `Báo cáo ${period.value === 'week' ? 'tuần' : 'tháng'} của ${studentName(r)} (${shortDate(r.periodStart)} – ${shortDate(r.periodEnd)})`,
    r.summaryVi || '',
    `Chuyên cần: ${fmtPct(attendancePct(r))} · Bài tập: ${r.homework?.submitted ?? 0}/${r.homework?.total ?? 0} · Làm đúng: ${fmtPct(correctPct(r))}`,
    ...(r.highlightsVi ?? []).map((h) => `• ${h}`),
    ...(r.recommendationsVi ?? []).map((h) => `→ ${h}`),
  ];
  return lines.filter(Boolean).join('\n');
}
async function copyShareText(r: EcParentPeriodicReport) {
  const text = shareText(r);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard API bị chặn (http/quyền): fallback textarea + execCommand.
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) {
      message.warning(tx('Trình duyệt không cho sao chép — hãy mở chi tiết và copy thủ công.',
        'Clipboard blocked — open the detail and copy manually.'));
      return;
    }
  }
  message.success(tx(`Đã copy nội dung gửi Zalo cho phụ huynh của ${studentName(r)}.`,
    `Copied the Zalo message for ${studentName(r)}'s parent.`));
}

/**
 * In A4 chỉ phần báo cáo: clone node báo cáo ra body rồi print CSS ẩn mọi thứ khác,
 * tránh bị drawer/layout cắt hoặc in kèm sidebar (cùng tinh thần biên lai B4).
 */
function printReport() {
  const node = document.getElementById('ec-parent-report-print');
  if (!node) return;
  const clone = node.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  const wrap = document.createElement('div');
  wrap.className = 'ec-parent-print-clone';
  wrap.appendChild(clone);
  document.body.appendChild(wrap);
  document.body.classList.add('ec-printing-parent-report');
  const cleanup = () => {
    wrap.remove();
    document.body.classList.remove('ec-printing-parent-report');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1000);
}

/** mastery/strengths/weaknesses/upcomingSessions: shape linh hoạt từ backend. */
function genericText(v: any): string {
  if (v === null || v === undefined) return '—';
  if (typeof v !== 'object') return String(v);
  const label = [v.name ?? v.title ?? v.className ?? v.subject, v.skill, v.topic]
    .filter(Boolean).join(' · ');
  const extras = [
    v.level ?? v.cefrLevel, v.score !== undefined ? `${tx('điểm', 'score')} ${v.score}` : '',
    v.mastery !== undefined ? `${tx('thành thạo', 'mastery')} ${fmtPct(pct(v.mastery))}` : '',
    v.percent !== undefined ? fmtPct(pct(v.percent)) : '',
    v.rate !== undefined ? fmtPct(pct(v.rate)) : '',
    v.note, v.description,
  ].filter((x) => x !== undefined && x !== null && x !== '');
  return [label, ...extras].filter(Boolean).join(' · ') || displayValue(v);
}
function sessionText(v: any): string {
  if (!v || typeof v !== 'object') return String(v ?? '—');
  const hhmm = (m?: number) => (m === undefined || m === null ? ''
    : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  const when = v.startTime || v.start
    ? shortDateTime(v.startTime ?? v.start)
    : [shortDate(v.date ?? v.sessionDate),
      [hhmm(v.startMinutes), hhmm(v.endMinutes)].filter(Boolean).join('–')].filter(Boolean).join(' ');
  return [when, v.className ?? v.title ?? v.name, v.topic, v.teacherName, v.roomName ?? v.room]
    .filter(Boolean).join(' · ');
}

// Tổng width ~1160px, không cột fixed (bài học B3); màn nhỏ scroll ngang.
const columns = computed(() => [
  { title: tx('Học viên', 'Student'), key: 'student', width: 185 },
  {
    title: tx('Chuyên cần', 'Attendance'), key: 'attendance', width: 145,
    sorter: (a: EcParentPeriodicReport, b: EcParentPeriodicReport) =>
      (attendancePct(a) ?? -1) - (attendancePct(b) ?? -1),
  },
  { title: tx('Bài tập', 'Homework'), key: 'homework', width: 140 },
  { title: tx('Làm đúng', 'Correct'), key: 'correct', width: 125 },
  {
    title: tx('Công nợ', 'Outstanding'), key: 'outstanding', width: 130,
    sorter: (a: EcParentPeriodicReport, b: EcParentPeriodicReport) =>
      (a.outstandingAmount ?? 0) - (b.outstandingAmount ?? 0),
  },
  { title: tx('Buổi còn lại', 'Sessions left'), key: 'remaining', width: 105 },
  { title: tx('Tình trạng', 'Status'), key: 'status', width: 130 },
  { title: t('actions'), key: 'actions', width: 200 },
]);
</script>

<template>
  <div>
    <Space wrap style="margin-bottom: 16px">
      <RadioGroup :value="period" button-style="solid"
        @change="(e: any) => setPeriod(e.target.value)">
        <Radio value="week">{{ tx('Báo cáo tuần', 'Weekly report') }}</Radio>
        <Radio value="month">{{ tx('Báo cáo tháng', 'Monthly report') }}</Radio>
      </RadioGroup>
      <Tag v-if="periodRange" color="blue">
        {{ tx('Kỳ', 'Period') }}: {{ periodRange }}
      </Tag>
      <Input v-model:value="search" allow-clear style="width: 260px"
        :placeholder="tx('Tìm học viên, lớp, phụ huynh…', 'Search student, class, parent…')" />
      <Checkbox v-model:checked="onlyConcerns">
        {{ tx('Chỉ học viên cần lưu ý', 'Only students needing attention') }}
      </Checkbox>
      <Button :loading="loading" @click="load">{{ t('refresh') }}</Button>
    </Space>

    <Alert v-if="error" type="error" show-icon style="margin-bottom: 12px"
      :message="tx('Không tải được báo cáo phụ huynh', 'Failed to load parent reports')"
      :description="error">
      <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
    </Alert>

    <Spin :spinning="loading">
      <Row :gutter="[12, 12]" style="margin-bottom: 16px">
        <Col v-for="k in kpis" :key="k.title" :xs="12" :sm="8" :xl="4">
          <Card size="small"><Statistic :title="k.title" :value="k.value" /></Card>
        </Col>
      </Row>

      <Table :data-source="visible" :columns="columns"
        :row-key="(r: EcParentPeriodicReport) => r.student?.id ?? studentName(r)"
        size="small" :scroll="{ x: 'max-content' }"
        :pagination="{ pageSize: 20, showTotal: () => `${t('total')}: ${visible.length}` }">
        <template #emptyText>
          <Empty :description="tx(
            `Chưa có báo cáo phụ huynh ${period === 'week' ? 'tuần' : 'tháng'} này. Báo cáo sẽ có khi học viên có buổi học/bài tập trong kỳ.`,
            `No ${period === 'week' ? 'weekly' : 'monthly'} parent reports yet for this period.`)" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'student'">
            <strong>{{ studentName(record as EcParentPeriodicReport) }}</strong>
            <div v-if="studentCode(record as EcParentPeriodicReport) || record.student?.className" style="color: #666">
              {{ [studentCode(record as EcParentPeriodicReport), record.student?.className].filter(Boolean).join(' · ') }}
            </div>
            <div v-if="parentOf(record as EcParentPeriodicReport)" style="color: #999">{{ parentOf(record as EcParentPeriodicReport) }}</div>
          </template>
          <template v-else-if="column.key === 'attendance'">
            <strong :style="{ color: pctColor(attendancePct(record as EcParentPeriodicReport)) }">
              {{ fmtPct(attendancePct(record as EcParentPeriodicReport)) }}
            </strong>
            <Progress v-if="attendancePct(record as EcParentPeriodicReport) !== null" :percent="attendancePct(record as EcParentPeriodicReport) ?? 0"
              :show-info="false" size="small" :stroke-color="pctColor(attendancePct(record as EcParentPeriodicReport))" />
            <div style="color: #666">
              {{ (record.attendance?.present ?? 0) + (record.attendance?.late ?? 0) + (record.attendance?.online ?? 0) }}/{{ record.attendance?.total ?? 0 }}
              {{ tx('buổi', 'sessions') }}
            </div>
          </template>
          <template v-else-if="column.key === 'homework'">
            <strong :style="{ color: pctColor(homeworkPct(record as EcParentPeriodicReport)) }">{{ fmtPct(homeworkPct(record as EcParentPeriodicReport)) }}</strong>
            <div style="color: #666">
              {{ record.homework?.submitted ?? 0 }}/{{ record.homework?.total ?? 0 }} {{ tx('bài', 'assignments') }}
              <span v-if="record.homework?.averageScore !== undefined && record.homework?.averageScore !== null">
                · {{ tx('TB', 'avg') }} {{ record.homework.averageScore }}
              </span>
            </div>
          </template>
          <template v-else-if="column.key === 'correct'">
            <strong :style="{ color: pctColor(correctPct(record as EcParentPeriodicReport)) }">{{ fmtPct(correctPct(record as EcParentPeriodicReport)) }}</strong>
            <div style="color: #666">
              {{ record.learning?.correctCount ?? 0 }}/{{ record.learning?.questionsAnswered ?? 0 }}
              {{ tx('câu', 'questions') }}
            </div>
          </template>
          <template v-else-if="column.key === 'outstanding'">
            <strong :style="{ color: (record.outstandingAmount ?? 0) > 0 ? '#cf1322' : '#389e0d' }">
              {{ formatMoney(record.outstandingAmount ?? 0) }}
            </strong>
          </template>
          <template v-else-if="column.key === 'remaining'">
            <Tag :color="record.remainingSessions === undefined || record.remainingSessions === null
              ? 'default' : record.remainingSessions <= 2 ? 'red' : record.remainingSessions <= 5 ? 'orange' : 'green'">
              {{ record.remainingSessions ?? '—' }} {{ tx('buổi', 'sessions') }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag v-if="(record.concernsVi?.length ?? 0) > 0" color="orange">
              {{ record.concernsVi.length }} {{ tx('lưu ý', 'concerns') }}
            </Tag>
            <Tag v-else-if="(record.highlightsVi?.length ?? 0) > 0" color="green">
              {{ tx('Tiến bộ tốt', 'Good progress') }}
            </Tag>
            <Tag v-else color="default">{{ tx('Ổn định', 'Stable') }}</Tag>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space wrap>
              <Button size="small" type="primary" @click="openDetail(record as EcParentPeriodicReport)">
                {{ tx('Xem chi tiết', 'View detail') }}
              </Button>
              <Button size="small" @click="copyShareText(record as EcParentPeriodicReport)">
                {{ tx('Copy gửi Zalo', 'Copy for Zalo') }}
              </Button>
            </Space>
          </template>
        </template>
      </Table>
    </Spin>

    <!-- Chi tiết báo cáo của một học viên -->
    <Drawer v-model:open="detailOpen" :width="720"
      :content-wrapper-style="{ maxWidth: '100vw' }"
      :title="detail ? tx(`Báo cáo phụ huynh — ${studentName(detail)}`, `Parent report — ${studentName(detail)}`) : ''">
      <template v-if="detail" #extra>
        <Space wrap>
          <Button @click="copyShareText(detail)">{{ tx('Copy gửi Zalo', 'Copy for Zalo') }}</Button>
          <Button type="primary" @click="printReport">{{ tx('In báo cáo (A4)', 'Print report (A4)') }}</Button>
        </Space>
      </template>

      <div v-if="detail" id="ec-parent-report-print" class="ec-parent-report">
        <div class="ec-parent-report-head">
          <div class="ec-parent-report-title">
            {{ tx(`Báo cáo học tập ${period === 'week' ? 'tuần' : 'tháng'}`,
              `${period === 'week' ? 'Weekly' : 'Monthly'} learning report`) }}
          </div>
          <div>
            <strong>{{ studentName(detail) }}</strong>
            <span v-if="studentCode(detail)"> · {{ studentCode(detail) }}</span>
            <span v-if="detail.student?.className"> · {{ detail.student.className }}</span>
          </div>
          <div style="color: #666">
            {{ tx('Kỳ', 'Period') }} {{ shortDate(detail.periodStart) }} – {{ shortDate(detail.periodEnd) }}
            <span v-if="parentOf(detail)"> · {{ tx('Phụ huynh', 'Parent') }}: {{ parentOf(detail) }}</span>
          </div>
        </div>

        <p v-if="isEn ? (detail.summaryEn || detail.summaryVi) : detail.summaryVi" class="ec-parent-summary">
          {{ isEn ? (detail.summaryEn || detail.summaryVi) : detail.summaryVi }}
        </p>

        <Descriptions bordered size="small" :column="{ xs: 1, sm: 2, md: 3 }">
          <DescriptionsItem :label="tx('Chuyên cần', 'Attendance')">
            <strong :style="{ color: pctColor(attendancePct(detail)) }">{{ fmtPct(attendancePct(detail)) }}</strong>
            ({{ detail.attendance?.present ?? 0 }} {{ tx('có mặt', 'present') }},
            {{ detail.attendance?.late ?? 0 }} {{ tx('muộn', 'late') }},
            {{ detail.attendance?.online ?? 0 }} online,
            {{ detail.attendance?.absentExcused ?? 0 }} {{ tx('vắng có phép', 'excused') }},
            {{ detail.attendance?.absentUnexcused ?? 0 }} {{ tx('vắng không phép', 'unexcused') }}
            / {{ detail.attendance?.total ?? 0 }})
          </DescriptionsItem>
          <DescriptionsItem :label="tx('Bài tập về nhà', 'Homework')">
            <strong :style="{ color: pctColor(homeworkPct(detail)) }">{{ fmtPct(homeworkPct(detail)) }}</strong>
            ({{ detail.homework?.submitted ?? 0 }}/{{ detail.homework?.total ?? 0 }})
            <span v-if="detail.homework?.averageScore !== undefined && detail.homework?.averageScore !== null">
              · {{ tx('điểm TB', 'avg score') }} {{ detail.homework.averageScore }}
            </span>
          </DescriptionsItem>
          <DescriptionsItem :label="tx('Luyện tập', 'Practice')">
            {{ detail.learning?.attemptsCompleted ?? 0 }} {{ tx('lượt', 'attempts') }} ·
            {{ tx('đúng', 'correct') }} <strong :style="{ color: pctColor(correctPct(detail)) }">{{ fmtPct(correctPct(detail)) }}</strong>
            ({{ detail.learning?.correctCount ?? 0 }}/{{ detail.learning?.questionsAnswered ?? 0 }}) ·
            +{{ detail.learning?.xpEarned ?? 0 }} XP · +{{ detail.learning?.starsEarned ?? 0 }} ⭐
          </DescriptionsItem>
          <DescriptionsItem :label="tx('Công nợ còn lại', 'Outstanding balance')">
            <strong :style="{ color: (detail.outstandingAmount ?? 0) > 0 ? '#cf1322' : '#389e0d' }">
              {{ formatMoney(detail.outstandingAmount ?? 0) }}
            </strong>
          </DescriptionsItem>
          <DescriptionsItem :label="tx('Buổi học còn lại', 'Sessions remaining')">
            {{ detail.remainingSessions ?? '—' }}
          </DescriptionsItem>
          <DescriptionsItem :label="tx('Báo cáo tạo lúc', 'Generated at')">
            {{ shortDateTime(detail.generatedAt) }}
          </DescriptionsItem>
        </Descriptions>

        <template v-if="detail.highlightsVi?.length">
          <h4>🌟 {{ tx('Điểm nổi bật', 'Highlights') }}</h4>
          <ul><li v-for="(h, i) in detail.highlightsVi" :key="i">{{ h }}</li></ul>
        </template>
        <template v-if="detail.concernsVi?.length">
          <h4>⚠️ {{ tx('Cần lưu ý', 'Concerns') }}</h4>
          <ul><li v-for="(h, i) in detail.concernsVi" :key="i">{{ h }}</li></ul>
        </template>
        <template v-if="detail.recommendationsVi?.length">
          <h4>💡 {{ tx('Gợi ý cho phụ huynh', 'Recommendations') }}</h4>
          <ul><li v-for="(h, i) in detail.recommendationsVi" :key="i">{{ h }}</li></ul>
        </template>
        <template v-if="detail.strengths?.length || detail.weaknesses?.length">
          <Row :gutter="16">
            <Col v-if="detail.strengths?.length" :xs="24" :sm="12">
              <h4>{{ tx('Điểm mạnh', 'Strengths') }}</h4>
              <ul><li v-for="(s, i) in detail.strengths" :key="i">{{ genericText(s) }}</li></ul>
            </Col>
            <Col v-if="detail.weaknesses?.length" :xs="24" :sm="12">
              <h4>{{ tx('Cần cải thiện', 'To improve') }}</h4>
              <ul><li v-for="(s, i) in detail.weaknesses" :key="i">{{ genericText(s) }}</li></ul>
            </Col>
          </Row>
        </template>
        <template v-if="detail.mastery?.length">
          <h4>{{ tx('Mức thành thạo theo kỹ năng', 'Mastery by skill') }}</h4>
          <Space wrap>
            <Tag v-for="(m, i) in detail.mastery" :key="i" color="blue">{{ genericText(m) }}</Tag>
          </Space>
        </template>

        <h4>{{ tx('Nhận xét của giáo viên', 'Teacher comments') }}</h4>
        <ul v-if="detail.teacherComments?.length">
          <li v-for="(c, i) in detail.teacherComments" :key="i">
            <span style="color: #666">{{ shortDate(c.date) }}<span v-if="c.source"> · {{ c.source }}</span>:</span>
            {{ c.text || '—' }}
          </li>
        </ul>
        <p v-else style="color: #999">
          {{ tx('Chưa có nhận xét giáo viên trong kỳ này.', 'No teacher comments in this period yet.') }}
        </p>

        <template v-if="detail.upcomingSessions?.length">
          <h4>{{ tx('Buổi học sắp tới', 'Upcoming sessions') }}</h4>
          <ul><li v-for="(s, i) in detail.upcomingSessions" :key="i">{{ sessionText(s) }}</li></ul>
        </template>
      </div>

      <template v-if="detail">
        <Divider />
        <h4>{{ tx('Nội dung gửi Zalo cho phụ huynh', 'Zalo message for the parent') }}</h4>
        <Textarea :value="shareText(detail)" readonly :rows="7" />
        <Space wrap style="margin-top: 12px">
          <Button type="primary" @click="copyShareText(detail)">
            {{ tx('Copy nội dung gửi Zalo', 'Copy Zalo message') }}
          </Button>
          <Button @click="printReport">{{ tx('In báo cáo (A4)', 'Print report (A4)') }}</Button>
        </Space>
      </template>
    </Drawer>
  </div>
</template>

<style>
.ec-parent-report { color: #111; background: #fff; font-size: 14px; }
.ec-parent-report-head { text-align: center; border-bottom: 2px solid #1677ff; padding-bottom: 12px; margin-bottom: 12px; }
.ec-parent-report-title { font-size: 20px; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; }
.ec-parent-summary { background: #f0f7ff; border-left: 4px solid #1677ff; padding: 10px 12px; }
.ec-parent-report h4 { margin: 16px 0 6px; font-size: 15px; }
.ec-parent-report ul { margin: 0; padding-left: 20px; }
.ec-parent-report li { margin: 2px 0; }
@media screen {
  .ec-parent-print-clone { display: none; }
}
@media print {
  @page { size: A4; margin: 15mm; }
  body.ec-printing-parent-report > *:not(.ec-parent-print-clone) { display: none !important; }
  .ec-parent-print-clone { display: block !important; }
  .ec-parent-print-clone .ec-parent-report { font-size: 13px; }
}
</style>
