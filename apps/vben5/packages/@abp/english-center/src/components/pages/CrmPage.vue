<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * CRM tuyển sinh nâng cao (B5): KPI SLA/follow-up, pipeline kanban, danh sách lead
 * (tạo/sửa + chống trùng SĐT), việc cần gọi lại, báo cáo chuyển đổi theo nguồn/tư vấn,
 * lịch test/học thử, funnel. Contract: leads/log-contact, leads/follow-ups,
 * leads/conversion-report, leads/check-duplicate.
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Checkbox, Col, Empty, Form, FormItem, Input, Modal,
  Popconfirm, Progress, Radio, RadioGroup, Row, Select, Space, Spin, Statistic,
  Switch, TabPane, Table, Tabs, Tag, Textarea, message,
} from 'ant-design-vue';
import { displayValue, ecErrorMessage, formatDate, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import {
  LEAD_SOURCES, LEAD_SOURCE_LABELS, LEAD_STAGES, LEAD_STAGE_LABELS, normalizeLeadSource,
  type EcLead, type EcLeadConversionReport, type EcLeadDuplicateCheck,
  type EcLeadFollowUpFilter, type EcLeadSlaStatus, type EcRecord,
} from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import ReferralTab from './ReferralTab.vue';
import { col, fld, opts } from './shared';

const { t, isEn, label } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const leads = ref<EcLead[]>([]);
const leadsTotal = ref(0);
const funnel = ref<any>(null);
const conversion = ref<EcLeadConversionReport | null>(null);
const conversionError = ref('');
const branches = ref<{ label: string; value: string }[]>([]);
const loading = ref(false);
const error = ref('');
const todayFollowUps = ref<number | null>(null);
const overdueFollowUps = ref<number | null>(null);

const stageOf = (l: EcLead) => l.stage ?? (l as any).status ?? 'New';
const stageLabel = (s: string) => (LEAD_STAGE_LABELS[s] ? label(LEAD_STAGE_LABELS[s]) : s);
const sourceLabel = (s?: string) => {
  const k = normalizeLeadSource(s);
  return LEAD_SOURCE_LABELS[k] ? label(LEAD_SOURCE_LABELS[k]) : displayValue(s);
};
const stages = computed(() => [...new Set([...LEAD_STAGES, ...leads.value.map(stageOf)])]);
const byStage = (s: string) => leads.value.filter((l) => stageOf(l) === s);
const isClosed = (l: EcLead) => ['Enrolled', 'Lost'].includes(stageOf(l));

const SLA_META: Record<EcLeadSlaStatus, { color: string; vi: string; en: string }> = {
  Met: { color: 'green', vi: 'Đúng hạn SLA', en: 'SLA met' },
  DueSoon: { color: 'gold', vi: 'Sắp quá hạn SLA', en: 'SLA due soon' },
  Breached: { color: 'red', vi: 'Quá hạn SLA', en: 'SLA breached' },
  Pending: { color: 'blue', vi: 'Chờ liên hệ', en: 'Awaiting first contact' },
  NotApplicable: { color: 'default', vi: 'Không áp dụng SLA', en: 'SLA n/a' },
};
function slaOf(l: EcLead): EcLeadSlaStatus {
  if (l.slaStatus && SLA_META[l.slaStatus]) return l.slaStatus;
  // Fallback khi backend chưa trả slaStatus: suy từ dữ liệu liên hệ sẵn có.
  if (isClosed(l)) return 'NotApplicable';
  if (l.firstContactedAt || (l.contactAttempts ?? 0) > 0) return 'Met';
  if (l.slaDueAt && new Date(l.slaDueAt).getTime() < Date.now()) return 'Breached';
  return 'Pending';
}
const followUpOverdue = (l: EcLead) =>
  !isClosed(l) && !!l.nextFollowUpAt && new Date(l.nextFollowUpAt).getTime() < Date.now();
const shortDateTime = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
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
const responseText = (mins?: number) => {
  if (mins === undefined || mins === null || Number.isNaN(Number(mins))) return '—';
  const m = Math.round(Number(mins));
  if (m < 60) return tx(`${m} phút`, `${m} min`);
  const h = Math.floor(m / 60); const rest = m % 60;
  return tx(`${h} giờ${rest ? ` ${rest} phút` : ''}`, `${h}h${rest ? ` ${rest}m` : ''}`);
};
/** Lỗi backend -> thông điệp thân thiện tiếng Việt (không nuốt lỗi). */
function crmError(e: any, fallback?: string): string {
  const code = e?.response?.data?.error?.code || e?.data?.error?.code || e?.error?.code || '';
  const msg = ecErrorMessage(e, fallback ?? t('error'));
  if (String(code).includes('DuplicateLeadPhone') || /DuplicateLeadPhone/.test(msg))
    return tx('Số điện thoại này đã có lead khác trong hệ thống. Hãy mở lead cũ để chăm sóc tiếp, tránh tạo trùng.',
      'This phone number already belongs to another lead. Open the existing lead instead of creating a duplicate.');
  return msg;
}

const kpis = computed(() => {
  // Khớp định nghĩa API follow-ups?filter=overdue (theo ngày UTC), tránh KPI lệch tab Việc cần gọi lại.
  const overdue = overdueFollowUps.value ?? leads.value.filter((l) => slaOf(l) === 'Breached' || followUpOverdue(l)).length;
  const dueSoon = leads.value.filter((l) => slaOf(l) === 'DueSoon').length;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);
  const todayLocal = leads.value.filter((l) => l.nextFollowUpAt
    && new Date(l.nextFollowUpAt) >= start && new Date(l.nextFollowUpAt) < end).length;
  const rows = conversion.value?.bySource ?? [];
  const repTotal = rows.reduce((s, r) => s + (r.total ?? 0), 0);
  const repEnrolled = rows.reduce((s, r) => s + (r.enrolled ?? 0), 0);
  const enrolled = repTotal ? repEnrolled : leads.value.filter((l) => stageOf(l) === 'Enrolled').length;
  const total = repTotal || leadsTotal.value || leads.value.length;
  return [
    { key: 'total', title: tx('Tổng lead', 'Total leads'), value: leadsTotal.value || leads.value.length,
      sub: tx(`${leads.value.filter((l) => stageOf(l) === 'New').length} lead mới chưa liên hệ`,
        `${leads.value.filter((l) => stageOf(l) === 'New').length} new, not contacted`), color: undefined as string | undefined },
    { key: 'overdue', title: tx('Quá hạn SLA / gọi lại', 'Overdue SLA / follow-up'), value: overdue,
      sub: tx(`${dueSoon} lead sắp quá hạn SLA`, `${dueSoon} leads due soon`), color: overdue ? '#cf1322' : '#389e0d' },
    { key: 'today', title: tx('Việc gọi lại hôm nay', 'Follow-ups today'), value: todayFollowUps.value ?? todayLocal,
      sub: tx('Theo lịch hẹn gọi lại', 'By scheduled follow-up'), color: '#1677ff' },
    { key: 'rate', title: tx('Tỉ lệ chuyển đổi nhập học', 'Enrollment conversion'),
      value: total ? rateText(enrolled / total) : '—',
      sub: tx(`${enrolled}/${total} lead đã nhập học`, `${enrolled}/${total} leads enrolled`), color: '#389e0d' },
  ];
});

async function load() {
  loading.value = true; error.value = ''; conversionError.value = '';
  const [leadRes, funnelRes, convRes, todayRes, overdueRes] = await Promise.allSettled([
    api.list('leads', { maxResultCount: 200 }),
    api.funnel(),
    api.leadConversionReport(),
    api.leadFollowUps('today', false),
    api.leadFollowUps('overdue', false),
  ]);
  if (leadRes.status === 'fulfilled') {
    leads.value = leadRes.value.items as EcLead[];
    leadsTotal.value = leadRes.value.totalCount;
  } else { leads.value = []; error.value = crmError(leadRes.reason); }
  funnel.value = funnelRes.status === 'fulfilled' ? funnelRes.value : null;
  if (convRes.status === 'fulfilled') conversion.value = convRes.value;
  else { conversion.value = null; conversionError.value = crmError(convRes.reason); }
  todayFollowUps.value = todayRes.status === 'fulfilled' ? todayRes.value.length : null;
  overdueFollowUps.value = overdueRes.status === 'fulfilled' ? overdueRes.value.length : null;
  loading.value = false;
}
async function loadBranches() {
  try {
    const res = await api.list('branches', { maxResultCount: 200 });
    branches.value = res.items.filter((b: any) => b.id)
      .map((b: any) => ({ label: b.name ?? b.code ?? b.id, value: b.id }));
  } catch { branches.value = []; }
}
async function move(lead: EcLead, stage: string) {
  try {
    await api.moveLeadStage(lead.id, stage);
    message.success(tx(`Đã chuyển lead sang giai đoạn “${stageLabel(stage)}”.`, `Lead moved to “${stageLabel(stage)}”.`));
    await load();
  } catch (e) { message.error(crmError(e)); }
}
async function convert(record: EcRecord, reload: () => void) {
  try {
    await api.convertAppointment(record.id!);
    message.success(tx('Đã chuyển thành học viên.', 'Converted to student.'));
    reload(); await load();
  } catch (e) { message.error(crmError(e)); }
}

/* ---- Danh sách lead: tìm kiếm/lọc phía client trên dữ liệu đã tải ---- */
const leadSearch = ref('');
const leadStageFilter = ref<string | undefined>(undefined);
const visibleLeads = computed(() => {
  const q = leadSearch.value.trim().toLowerCase();
  return leads.value.filter((l) =>
    (!leadStageFilter.value || stageOf(l) === leadStageFilter.value)
    && (!q || [l.fullName, l.phone, l.normalizedPhone, l.email, sourceLabel(l.source)]
      .some((v) => String(v ?? '').toLowerCase().includes(q))));
});
const leadColumns = computed(() => [
  { title: tx('Họ tên', 'Full name'), key: 'fullName', width: 190 },
  { title: tx('Điện thoại', 'Phone'), key: 'phone', width: 140 },
  { title: tx('Nguồn', 'Source'), key: 'source', width: 130 },
  { title: tx('Giai đoạn', 'Stage'), key: 'stage', width: 130 },
  { title: 'SLA', key: 'sla', width: 160 },
  { title: tx('Hạn gọi lại', 'Next follow-up'), key: 'nextFollowUpAt', width: 170 },
  { title: tx('Liên hệ', 'Contact'), key: 'contact', width: 170 },
  { title: tx('Cơ sở', 'Branch'), key: 'branchName', width: 140 },
  { title: tx('Ngày tạo', 'Created'), key: 'createdAt', width: 140 },
  // Không fixed cột Thao tác: tránh đè cột ở 1024–1440px (bài học B3), bảng scroll ngang khi hẹp.
  { title: t('actions'), key: 'actions', width: 260 },
]);

/* ---- Tạo / sửa lead + chống trùng SĐT ---- */
const toLocalInput = (v?: string) => {
  if (!v) return undefined;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v?: string) => (v ? new Date(v).toISOString() : undefined);

const leadModalOpen = ref(false);
const leadSaving = ref(false);
const editingLeadId = ref<string | null>(null);
const leadForm = reactive({
  fullName: '', phone: '', email: '', source: 'Facebook', stage: 'New',
  branchId: undefined as string | undefined,
  nextFollowUpAt: undefined as string | undefined, followUpNote: '', note: '', lostReason: '',
});
const duplicate = ref<EcLeadDuplicateCheck | null>(null);
const duplicateChecking = ref(false);
const duplicateCheckedPhone = ref('');
const duplicateBlocking = computed(() =>
  !!duplicate.value?.isDuplicate && duplicate.value.existingLeadId !== editingLeadId.value);
async function checkDuplicate() {
  const phone = leadForm.phone.trim();
  duplicate.value = null;
  if (!phone) { duplicateCheckedPhone.value = ''; return; }
  duplicateChecking.value = true;
  try {
    duplicate.value = await api.checkLeadDuplicate(phone);
    duplicateCheckedPhone.value = phone;
  } catch {
    // Không chặn tạo lead chỉ vì endpoint kiểm tra lỗi; backend vẫn chặn trùng khi lưu.
    duplicate.value = null; duplicateCheckedPhone.value = '';
  } finally { duplicateChecking.value = false; }
}
function openCreateLead() {
  editingLeadId.value = null; duplicate.value = null; duplicateCheckedPhone.value = '';
  Object.assign(leadForm, {
    fullName: '', phone: '', email: '', source: 'Facebook', stage: 'New',
    branchId: undefined, nextFollowUpAt: undefined, followUpNote: '', note: '', lostReason: '',
  });
  leadModalOpen.value = true;
}
function openEditLead(l: EcLead) {
  editingLeadId.value = l.id; duplicate.value = null; duplicateCheckedPhone.value = '';
  Object.assign(leadForm, {
    fullName: l.fullName ?? '', phone: l.phone ?? '', email: l.email ?? '',
    source: normalizeLeadSource(l.source), stage: stageOf(l), branchId: l.branchId,
    nextFollowUpAt: toLocalInput(l.nextFollowUpAt), followUpNote: l.followUpNote ?? '',
    note: l.note ?? '', lostReason: l.lostReason ?? '',
  });
  leadModalOpen.value = true;
}
async function saveLead() {
  if (!leadForm.fullName.trim()) { message.warning(tx('Vui lòng nhập họ tên lead.', 'Please enter the lead name.')); return; }
  if (!leadForm.phone.trim()) { message.warning(tx('Vui lòng nhập số điện thoại.', 'Please enter the phone number.')); return; }
  if (leadForm.phone.trim() !== duplicateCheckedPhone.value) await checkDuplicate();
  if (duplicateBlocking.value) {
    message.error(tx('Số điện thoại đã trùng với lead khác, không thể lưu.', 'Phone already belongs to another lead.'));
    return;
  }
  leadSaving.value = true;
  try {
    const data: EcRecord = {
      fullName: leadForm.fullName.trim(), phone: leadForm.phone.trim(),
      email: leadForm.email.trim() || undefined, source: leadForm.source, stage: leadForm.stage,
      branchId: leadForm.branchId, note: leadForm.note || undefined,
      nextFollowUpAt: fromLocalInput(leadForm.nextFollowUpAt),
      followUpNote: leadForm.followUpNote || undefined,
      lostReason: leadForm.stage === 'Lost' ? leadForm.lostReason || undefined : undefined,
    };
    if (editingLeadId.value) await api.crud('leads').update(editingLeadId.value, data);
    else await api.crud('leads').create(data);
    message.success(t('saved'));
    leadModalOpen.value = false;
    await load();
    if (activeTab.value === 'followups') await loadFollowUps();
  } catch (e) { message.error(crmError(e)); }
  finally { leadSaving.value = false; }
}
async function removeLead(l: EcLead) {
  try {
    await api.crud('leads').remove(l.id);
    message.success(t('deleted')); await load();
  } catch (e) { message.error(crmError(e)); }
}

/* ---- Ghi liên hệ ---- */
const CONTACT_CHANNELS = [
  { value: 'Call', vi: 'Gọi điện', en: 'Phone call' },
  { value: 'Zalo', vi: 'Zalo', en: 'Zalo' },
  { value: 'Email', vi: 'Email', en: 'Email' },
  { value: 'InPerson', vi: 'Gặp trực tiếp', en: 'In person' },
];
const contactOpen = ref(false);
const contactSaving = ref(false);
const contactLead = ref<EcLead | null>(null);
const contactForm = reactive({
  channel: 'Call', note: '',
  nextFollowUpAt: undefined as string | undefined, clearNextFollowUp: false,
});
function openLogContact(l: EcLead) {
  contactLead.value = l;
  Object.assign(contactForm, { channel: 'Call', note: '', nextFollowUpAt: undefined, clearNextFollowUp: false });
  contactOpen.value = true;
}
async function submitLogContact() {
  const lead = contactLead.value; if (!lead) return;
  contactSaving.value = true;
  try {
    await api.logLeadContact(lead.id, {
      channel: contactForm.channel,
      note: contactForm.note || undefined,
      nextFollowUpAt: contactForm.clearNextFollowUp ? undefined : fromLocalInput(contactForm.nextFollowUpAt),
      clearNextFollowUp: contactForm.clearNextFollowUp || undefined,
    });
    message.success(tx(`Đã ghi liên hệ với ${lead.fullName ?? 'lead'}.`, `Contact logged for ${lead.fullName ?? 'lead'}.`));
    contactOpen.value = false;
    await load();
    if (activeTab.value === 'followups') await loadFollowUps();
  } catch (e) { message.error(crmError(e)); }
  finally { contactSaving.value = false; }
}

/* ---- Việc cần gọi lại ---- */
const activeTab = ref('pipeline');
const followUpFilter = ref<EcLeadFollowUpFilter>('overdue');
const followUpMineOnly = ref(false);
const followUps = ref<EcLead[]>([]);
const followUpsLoading = ref(false);
const followUpsError = ref('');
async function loadFollowUps() {
  followUpsLoading.value = true; followUpsError.value = '';
  try { followUps.value = await api.leadFollowUps(followUpFilter.value, followUpMineOnly.value); }
  catch (e) { followUps.value = []; followUpsError.value = crmError(e); }
  finally { followUpsLoading.value = false; }
}
function onTabChange(key: string | number) {
  activeTab.value = String(key);
  if (activeTab.value === 'followups') loadFollowUps();
}
const followUpColumns = computed(() => [
  { title: tx('Họ tên', 'Full name'), key: 'fullName', width: 170 },
  { title: tx('Điện thoại', 'Phone'), key: 'phone', width: 130 },
  { title: tx('Nguồn / Giai đoạn', 'Source / Stage'), key: 'sourceStage', width: 170 },
  { title: 'SLA', key: 'sla', width: 150 },
  { title: tx('Hạn gọi lại', 'Follow-up due'), key: 'nextFollowUpAt', width: 170 },
  { title: tx('Liên hệ gần nhất', 'Last contact'), key: 'lastContactedAt', width: 170 },
  { title: tx('Tư vấn phụ trách', 'Assignee'), key: 'assignee', width: 150 },
  { title: t('actions'), key: 'actions', width: 210 },
]);

/* ---- Báo cáo chuyển đổi ---- */
const conversionColumns = computed(() => [
  { title: tx('Nhóm', 'Group'), key: 'label', width: 200 },
  { title: tx('Tổng lead', 'Total'), key: 'total', width: 110 },
  { title: tx('Nhập học', 'Enrolled'), key: 'enrolled', width: 110 },
  { title: tx('Đã mất', 'Lost'), key: 'lost', width: 100 },
  { title: tx('Tỉ lệ chuyển đổi', 'Conversion'), key: 'conversionRate', width: 220 },
  { title: tx('Phản hồi đầu tiên TB', 'Avg first response'), key: 'avgFirstResponseMinutes', width: 180 },
  { title: tx('Vi phạm SLA', 'SLA breached'), key: 'slaBreached', width: 130 },
]);

const apptCols = [col('leadName', 'Khách hàng', 'Lead'), col('fullName', 'Họ tên', 'Full name'),
  col('phone', 'Điện thoại', 'Phone'), col('type', 'Loại', 'Type', { tag: true }),
  col('scheduledAt', 'Thời gian', 'Scheduled at', { date: true }),
  col('status', 'Trạng thái', 'Status', { tag: true }), col('branchName', 'Cơ sở', 'Branch')];
const apptFields = [fld('leadId', 'ID lead', 'Lead ID'), fld('fullName', 'Họ tên', 'Full name'),
  fld('phone', 'Điện thoại', 'Phone'),
  fld('type', 'Loại (Test/Trial)', 'Type', { type: 'select', options: opts(['PlacementTest', 'TrialClass', 'Consultation']) }),
  fld('scheduledAt', 'Thời gian hẹn', 'Scheduled at', { type: 'datetime' }), fld('branchId', 'ID cơ sở', 'Branch ID'),
  fld('note', 'Ghi chú', 'Note', { type: 'textarea' })];

onMounted(() => { load(); loadBranches(); });
</script>

<template>
  <Card :title="t('crm')" :bordered="false">
    <template #extra>
      <Space wrap>
        <Button type="primary" v-access:code="['EnglishCenter.Leads.Create']" @click="openCreateLead">
          {{ tx('Thêm lead', 'Add lead') }}
        </Button>
        <Button @click="load">{{ t('refresh') }}</Button>
      </Space>
    </template>

    <Spin :spinning="loading">
      <Row :gutter="[12, 12]" style="margin-bottom: 16px">
        <Col v-for="k in kpis" :key="k.key" :xs="12" :lg="6">
          <Card size="small">
            <Statistic :title="k.title" :value="k.value"
              :value-style="k.color ? { color: k.color } : undefined" />
            <div style="color: #888; font-size: 12px">{{ k.sub }}</div>
          </Card>
        </Col>
      </Row>
      <Alert v-if="error" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('Không tải được danh sách lead', 'Failed to load leads')" :description="error">
        <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
      </Alert>

      <Tabs :active-key="activeTab" @change="onTabChange">
        <TabPane key="pipeline" :tab="tx('Pipeline tuyển sinh', 'Admissions pipeline')">
          <Empty v-if="!loading && !leads.length"
            :description="tx('Chưa có lead nào. Bấm “Thêm lead” để bắt đầu tuyển sinh.', 'No leads yet. Click “Add lead” to start.')" />
          <Row v-else :gutter="[10, 10]" style="flex-wrap: nowrap; overflow-x: auto; padding-bottom: 8px">
            <Col v-for="s in stages" :key="s" style="min-width: 252px; flex: 1 0 252px">
              <Card size="small" :title="`${stageLabel(s)} (${byStage(s).length})`">
                <Card v-for="lead in byStage(s)" :key="lead.id" size="small" style="margin-bottom: 8px">
                  <div><strong>{{ displayValue(lead.fullName) }}</strong></div>
                  <div>{{ displayValue(lead.phone) }}</div>
                  <Space wrap size="small" style="margin: 4px 0">
                    <Tag v-if="lead.source">{{ sourceLabel(lead.source) }}</Tag>
                    <Tag :color="SLA_META[slaOf(lead)].color">{{ tx(SLA_META[slaOf(lead)].vi, SLA_META[slaOf(lead)].en) }}</Tag>
                  </Space>
                  <div v-if="lead.nextFollowUpAt" :style="{ color: followUpOverdue(lead) ? '#cf1322' : '#888', fontSize: '12px' }">
                    {{ tx('Gọi lại', 'Follow up') }}: {{ shortDateTime(lead.nextFollowUpAt) }}
                    <span v-if="followUpOverdue(lead)">({{ tx('quá hạn', 'overdue') }})</span>
                  </div>
                  <div style="color: #888; font-size: 12px">
                    {{ tx('Đã liên hệ', 'Contacts') }}: {{ lead.contactAttempts ?? 0 }}
                    <template v-if="lead.lastContactedAt"> · {{ tx('gần nhất', 'last') }} {{ shortDateTime(lead.lastContactedAt) }}</template>
                  </div>
                  <Select :value="stageOf(lead)" size="small" style="width: 100%; margin-top: 6px"
                    :options="stages.map((v) => ({ value: v, label: stageLabel(v) }))"
                    @change="(v: any) => move(lead, v)" />
                  <Button size="small" block style="margin-top: 6px"
                    v-access:code="['EnglishCenter.Leads.Edit']" @click="openLogContact(lead)">
                    {{ tx('Ghi liên hệ', 'Log contact') }}
                  </Button>
                </Card>
                <Empty v-if="!byStage(s).length" :description="t('empty')" />
              </Card>
            </Col>
          </Row>
        </TabPane>

        <TabPane key="leads" tab="Lead">
          <Space wrap style="margin-bottom: 12px">
            <Input v-model:value="leadSearch" allow-clear style="width: 280px"
              :placeholder="tx('Tìm tên, SĐT, email, nguồn…', 'Search name, phone, email, source…')" />
            <Select v-model:value="leadStageFilter" allow-clear style="width: 200px"
              :placeholder="tx('Tất cả giai đoạn', 'All stages')"
              :options="stages.map((v) => ({ value: v, label: stageLabel(v) }))" />
            <span>{{ t('total') }}: {{ visibleLeads.length }}</span>
          </Space>
          <Table :data-source="visibleLeads" :columns="leadColumns" row-key="id" size="small"
            :scroll="{ x: 'max-content' }"
            :pagination="{ pageSize: 20, showTotal: (n: number) => `${t('total')}: ${n}` }">
            <template #emptyText>
              <Empty :description="tx('Không có lead phù hợp bộ lọc.', 'No leads match the filters.')" />
            </template>
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'fullName'">
                <div><strong>{{ displayValue(record.fullName) }}</strong></div>
                <div v-if="record.email" style="color: #888">{{ record.email }}</div>
              </template>
              <template v-else-if="column.key === 'phone'">{{ displayValue(record.phone) }}</template>
              <template v-else-if="column.key === 'source'"><Tag>{{ sourceLabel(record.source) }}</Tag></template>
              <template v-else-if="column.key === 'stage'"><Tag color="blue">{{ stageLabel(stageOf(record as EcLead)) }}</Tag></template>
              <template v-else-if="column.key === 'sla'">
                <Tag :color="SLA_META[slaOf(record as EcLead)].color">
                  {{ tx(SLA_META[slaOf(record as EcLead)].vi, SLA_META[slaOf(record as EcLead)].en) }}
                </Tag>
                <div v-if="record.slaDueAt" style="color: #888; font-size: 12px">
                  {{ tx('Hạn', 'Due') }}: {{ shortDateTime(record.slaDueAt) }}
                </div>
              </template>
              <template v-else-if="column.key === 'nextFollowUpAt'">
                <span :style="{ color: followUpOverdue(record as EcLead) ? '#cf1322' : undefined }">
                  {{ record.nextFollowUpAt ? shortDateTime(record.nextFollowUpAt) : '—' }}
                </span>
                <div v-if="record.followUpNote" style="color: #888; font-size: 12px">{{ record.followUpNote }}</div>
              </template>
              <template v-else-if="column.key === 'contact'">
                <div>{{ record.contactAttempts ?? 0 }} {{ tx('lần', 'times') }}</div>
                <div v-if="record.lastContactedAt" style="color: #888; font-size: 12px">
                  {{ tx('Gần nhất', 'Last') }}: {{ shortDateTime(record.lastContactedAt) }}
                </div>
              </template>
              <template v-else-if="column.key === 'branchName'">{{ displayValue(record.branchName) }}</template>
              <template v-else-if="column.key === 'createdAt'">{{ formatDate(record.creationTime ?? record.createdAt) }}</template>
              <template v-else-if="column.key === 'actions'">
                <Space wrap>
                  <Button size="small" type="primary" v-access:code="['EnglishCenter.Leads.Edit']"
                    @click="openLogContact(record as EcLead)">{{ tx('Ghi liên hệ', 'Log contact') }}</Button>
                  <Button size="small" v-access:code="['EnglishCenter.Leads.Edit']"
                    @click="openEditLead(record as EcLead)">{{ t('edit') }}</Button>
                  <Popconfirm :title="t('confirmDelete')" @confirm="removeLead(record as EcLead)">
                    <Button size="small" danger v-access:code="['EnglishCenter.Leads.Delete']">{{ t('delete') }}</Button>
                  </Popconfirm>
                </Space>
              </template>
            </template>
          </Table>
        </TabPane>

        <TabPane key="followups" :tab="tx('Việc cần gọi lại', 'Follow-ups')">
          <Space wrap style="margin-bottom: 12px">
            <RadioGroup v-model:value="followUpFilter" button-style="solid" @change="loadFollowUps">
              <Radio value="overdue">{{ tx('Quá hạn', 'Overdue') }}</Radio>
              <Radio value="today">{{ tx('Hôm nay', 'Today') }}</Radio>
              <Radio value="upcoming">{{ tx('Sắp tới', 'Upcoming') }}</Radio>
              <Radio value="all">{{ tx('Tất cả', 'All') }}</Radio>
            </RadioGroup>
            <Space>
              <Switch v-model:checked="followUpMineOnly" @change="loadFollowUps" />
              <span>{{ tx('Chỉ của tôi', 'Mine only') }}</span>
            </Space>
            <Button @click="loadFollowUps">{{ t('refresh') }}</Button>
          </Space>
          <Alert v-if="followUpsError" type="error" show-icon style="margin-bottom: 12px"
            :message="tx('Không tải được danh sách gọi lại', 'Failed to load follow-ups')"
            :description="followUpsError">
            <template #action><Button size="small" @click="loadFollowUps">{{ t('retry') }}</Button></template>
          </Alert>
          <Spin :spinning="followUpsLoading">
            <Table :data-source="followUps" :columns="followUpColumns" row-key="id" size="small"
              :scroll="{ x: 'max-content' }"
              :pagination="{ pageSize: 20, showTotal: (n: number) => `${t('total')}: ${n}` }">
              <template #emptyText>
                <Empty :description="tx('Không có việc gọi lại nào trong nhóm này. Tốt lắm!', 'No follow-ups in this group. Great!')" />
              </template>
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'fullName'"><strong>{{ displayValue(record.fullName) }}</strong></template>
                <template v-else-if="column.key === 'phone'">{{ displayValue(record.phone) }}</template>
                <template v-else-if="column.key === 'sourceStage'">
                  <Tag>{{ sourceLabel(record.source) }}</Tag>
                  <Tag color="blue">{{ stageLabel(stageOf(record as EcLead)) }}</Tag>
                </template>
                <template v-else-if="column.key === 'sla'">
                  <Tag :color="SLA_META[slaOf(record as EcLead)].color">
                    {{ tx(SLA_META[slaOf(record as EcLead)].vi, SLA_META[slaOf(record as EcLead)].en) }}
                  </Tag>
                </template>
                <template v-else-if="column.key === 'nextFollowUpAt'">
                  <span :style="{ color: followUpOverdue(record as EcLead) ? '#cf1322' : undefined, fontWeight: followUpOverdue(record as EcLead) ? 600 : undefined }">
                    {{ record.nextFollowUpAt ? shortDateTime(record.nextFollowUpAt) : '—' }}
                  </span>
                  <div v-if="record.followUpNote" style="color: #888; font-size: 12px">{{ record.followUpNote }}</div>
                </template>
                <template v-else-if="column.key === 'lastContactedAt'">
                  <div>{{ record.lastContactedAt ? shortDateTime(record.lastContactedAt) : tx('Chưa liên hệ', 'Never contacted') }}</div>
                  <div style="color: #888; font-size: 12px">{{ tx('Đã liên hệ', 'Contacts') }}: {{ record.contactAttempts ?? 0 }} {{ tx('lần', 'times') }}</div>
                </template>
                <template v-else-if="column.key === 'assignee'">
                  {{ displayValue(record.assignedToUserName ?? record.assigneeName) }}
                </template>
                <template v-else-if="column.key === 'actions'">
                  <Space wrap>
                    <Button size="small" type="primary" v-access:code="['EnglishCenter.Leads.Edit']"
                      @click="openLogContact(record as EcLead)">{{ tx('Ghi liên hệ', 'Log contact') }}</Button>
                    <Button size="small" v-access:code="['EnglishCenter.Leads.Edit']"
                      @click="openEditLead(record as EcLead)">{{ t('edit') }}</Button>
                  </Space>
                </template>
              </template>
            </Table>
          </Spin>
        </TabPane>

        <TabPane key="conversion" :tab="tx('Báo cáo chuyển đổi', 'Conversion report')">
          <Alert v-if="conversionError" type="warning" show-icon
            :message="tx('Chưa tải được báo cáo chuyển đổi', 'Conversion report unavailable')"
            :description="conversionError">
            <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
          </Alert>
          <template v-else>
            <Card v-for="section in [
              { key: 'bySource', title: tx('Theo nguồn lead', 'By source'), rows: conversion?.bySource ?? [], isSource: true },
              { key: 'byAssignee', title: tx('Theo tư vấn phụ trách', 'By consultant'), rows: conversion?.byAssignee ?? [], isSource: false },
            ]" :key="section.key" size="small" :title="section.title" style="margin-bottom: 16px">
              <Table :data-source="section.rows" :columns="conversionColumns" size="small"
                :scroll="{ x: 'max-content' }" :pagination="false"
                :row-key="(r: any) => r.key ?? r.label">
                <template #emptyText><Empty :description="t('empty')" /></template>
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'label'">
                    <strong>{{ section.isSource ? sourceLabel(record.key ?? record.label) : displayValue(record.label ?? record.key) }}</strong>
                  </template>
                  <template v-else-if="column.key === 'conversionRate'">
                    <Space>
                      <Progress :percent="ratePercent(record.conversionRate)" :show-info="false" size="small" style="width: 100px" />
                      <span>{{ rateText(record.conversionRate) }}</span>
                    </Space>
                  </template>
                  <template v-else-if="column.key === 'avgFirstResponseMinutes'">
                    {{ responseText(record.avgFirstResponseMinutes) }}
                  </template>
                  <template v-else-if="column.key === 'slaBreached'">
                    <Tag :color="(record.slaBreached ?? 0) > 0 ? 'red' : 'green'">{{ record.slaBreached ?? 0 }}</Tag>
                  </template>
                  <template v-else>{{ record[String(column.key)] ?? '—' }}</template>
                </template>
              </Table>
            </Card>
          </template>
        </TabPane>

        <TabPane key="referrals" :tab="tx('Giới thiệu bạn bè', 'Referrals')">
          <ReferralTab />
        </TabPane>

        <TabPane key="appointments" :tab="tx('Lịch test / Học thử', 'Tests / Trial classes')">
          <EcResourcePage resource="appointments" :title="tx('Lịch hẹn', 'Appointments')"
            :columns="apptCols" :fields="apptFields" permission-feature="Appointments">
            <template #row-actions="{ record, reload }">
              <Button size="small" type="primary" v-access:code="['EnglishCenter.Appointments.Edit']"
                @click="convert(record, reload)">{{ tx('Chuyển thành HV', 'Convert to student') }}</Button>
            </template>
          </EcResourcePage>
        </TabPane>
        <TabPane key="funnel" tab="Funnel"><EcDataView :data="funnel" /></TabPane>
      </Tabs>
    </Spin>

    <!-- Tạo / sửa lead -->
    <Modal v-model:open="leadModalOpen" :confirm-loading="leadSaving" width="720px"
      :title="editingLeadId ? tx('Sửa lead', 'Edit lead') : tx('Thêm lead mới', 'Add new lead')"
      :ok-text="t('save')" :cancel-text="t('cancel')" :ok-button-props="{ disabled: duplicateBlocking }"
      @ok="saveLead">
      <Alert v-if="duplicateBlocking" type="error" show-icon style="margin-bottom: 12px"
        :message="tx(`Số điện thoại đã trùng với lead “${duplicate?.existingLeadName ?? ''}” (giai đoạn: ${stageLabel(duplicate?.existingStage ?? '')}). Không thể tạo/sửa trùng — hãy chăm sóc lead cũ.`,
          `Phone already belongs to lead “${duplicate?.existingLeadName ?? ''}” (stage: ${stageLabel(duplicate?.existingStage ?? '')}).`)" />
      <Alert v-else-if="duplicate?.isDuplicate" type="warning" show-icon style="margin-bottom: 12px"
        :message="tx('Đây là số điện thoại của chính lead đang sửa.', 'This is the phone number of the lead being edited.')" />
      <Form layout="vertical">
        <Row :gutter="12">
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Họ tên', 'Full name')" required>
              <Input v-model:value="leadForm.fullName" :placeholder="tx('VD: Nguyễn Văn A', 'E.g. John Smith')" />
            </FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Điện thoại', 'Phone')" required
              :validate-status="duplicateBlocking ? 'error' : undefined"
              :help="duplicateChecking ? tx('Đang kiểm tra trùng số…', 'Checking for duplicates…') : undefined">
              <Input v-model:value="leadForm.phone" placeholder="0901234567" @blur="checkDuplicate" />
            </FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem label="Email"><Input v-model:value="leadForm.email" placeholder="phuhuynh@example.com" /></FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Nguồn lead', 'Lead source')">
              <Select v-model:value="leadForm.source" style="width: 100%"
                :options="LEAD_SOURCES.map((v) => ({ value: v, label: sourceLabel(v) }))" />
            </FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Giai đoạn', 'Stage')">
              <Select v-model:value="leadForm.stage" style="width: 100%"
                :options="LEAD_STAGES.map((v) => ({ value: v, label: stageLabel(v) }))" />
            </FormItem>
          </Col>
          <Col v-if="branches.length" :xs="24" :sm="12">
            <FormItem :label="tx('Cơ sở', 'Branch')">
              <Select v-model:value="leadForm.branchId" allow-clear style="width: 100%"
                :placeholder="tx('Chọn cơ sở', 'Select branch')" :options="branches" />
            </FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Hẹn gọi lại lúc', 'Next follow-up at')">
              <Input v-model:value="leadForm.nextFollowUpAt" type="datetime-local" />
            </FormItem>
          </Col>
          <Col :xs="24" :sm="12">
            <FormItem :label="tx('Nội dung cần gọi lại', 'Follow-up note')">
              <Input v-model:value="leadForm.followUpNote"
                :placeholder="tx('VD: Gọi xác nhận lịch học thử', 'E.g. Confirm trial class')" />
            </FormItem>
          </Col>
        </Row>
        <FormItem v-if="leadForm.stage === 'Lost'" :label="tx('Lý do mất lead', 'Lost reason')">
          <Input v-model:value="leadForm.lostReason"
            :placeholder="tx('VD: Học phí cao, đã chọn trung tâm khác…', 'E.g. Price, chose another center…')" />
        </FormItem>
        <FormItem :label="tx('Ghi chú', 'Note')">
          <Textarea v-model:value="leadForm.note" :rows="3"
            :placeholder="tx('Nhu cầu, trình độ hiện tại, khung giờ mong muốn…', 'Needs, current level, preferred schedule…')" />
        </FormItem>
      </Form>
    </Modal>

    <!-- Ghi liên hệ -->
    <Modal v-model:open="contactOpen" :confirm-loading="contactSaving"
      :title="tx('Ghi liên hệ', 'Log contact')" :ok-text="tx('Lưu liên hệ', 'Save contact')"
      :cancel-text="t('cancel')" @ok="submitLogContact">
      <p v-if="contactLead">
        <strong>{{ contactLead.fullName }}</strong>
        <span v-if="contactLead.phone"> · {{ contactLead.phone }}</span>
        · {{ tx('đã liên hệ', 'contacts so far') }} {{ contactLead.contactAttempts ?? 0 }} {{ tx('lần', 'times') }}
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Kênh liên hệ', 'Channel')">
          <RadioGroup v-model:value="contactForm.channel">
            <Radio v-for="c in CONTACT_CHANNELS" :key="c.value" :value="c.value">{{ tx(c.vi, c.en) }}</Radio>
          </RadioGroup>
        </FormItem>
        <FormItem :label="tx('Kết quả / ghi chú', 'Outcome / note')">
          <Textarea v-model:value="contactForm.note" :rows="3"
            :placeholder="tx('VD: Phụ huynh quan tâm lớp IELTS tối T3/T5, hẹn gọi lại sau khi xem học phí…',
              'E.g. Parent interested in IELTS evening class, call back after fee review…')" />
        </FormItem>
        <FormItem :label="tx('Hẹn gọi lại tiếp lúc', 'Schedule next follow-up')">
          <Input v-model:value="contactForm.nextFollowUpAt" type="datetime-local"
            :disabled="contactForm.clearNextFollowUp" />
        </FormItem>
        <Checkbox v-model:checked="contactForm.clearNextFollowUp">
          {{ tx('Không cần gọi lại nữa (xóa lịch hẹn gọi lại)', 'No further follow-up needed (clear schedule)') }}
        </Checkbox>
      </Form>
    </Modal>
  </Card>
</template>
