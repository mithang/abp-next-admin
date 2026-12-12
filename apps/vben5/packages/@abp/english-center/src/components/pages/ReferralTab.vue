<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Giới thiệu bạn bè (B14) — tab trong trang CRM tuyển sinh, cạnh Báo cáo chuyển đổi
 * (referral gắn lead nên đặt ở CRM thay vì Gamification).
 * Contract (api/english-center, camelCase):
 *   GET  referral/admin?skipCount&maxResultCount&status?
 *        -> { totalCount, items: [{ id, code, referrerName, referredName,
 *             referredPhoneMasked, status, rewardSpiritStones,
 *             creationTime, convertedTime, leadId }] }
 *   GET  referral/stats -> { total, pending, converted, rewarded, rejected,
 *             totalRewardSpiritStones,
 *             topReferrers: [{ referrerName, convertedCount, totalRewardSpiritStones }] }
 *   POST referral/{id}/convert { note? } -> { id, status, rewardSpiritStones, alreadyRewarded }
 *   POST referral/{id}/reject  { reason } -> { id, status }
 * Status: Pending | Rewarded | Rejected. SĐT người được giới thiệu CHỈ hiển thị
 * dạng đã mask từ backend (referredPhoneMasked), không suy đoán số thật.
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Modal, Row, Select, Space,
  Spin, Statistic, Table, Tag, Textarea, message,
} from 'ant-design-vue';
import { displayValue, ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcReferral, EcReferralStats } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const num = (v: any) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const fmtNum = (v: any) => num(v).toLocaleString('vi-VN');
function fmtDateTime(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
}

const STATUS_META: Record<string, { color: string; vi: string; en: string }> = {
  Pending: { color: 'gold', vi: 'Chờ xác nhận', en: 'Pending' },
  Rewarded: { color: 'green', vi: 'Đã đăng ký & đã thưởng', en: 'Enrolled & rewarded' },
  Rejected: { color: 'red', vi: 'Đã từ chối', en: 'Rejected' },
};
const statusMeta = (s?: string) =>
  STATUS_META[String(s ?? '')] ?? { color: 'default', vi: String(s ?? '—'), en: String(s ?? '—') };
const statusOptions = computed(() => [
  { value: 'Pending', label: tx('Chờ xác nhận', 'Pending') },
  { value: 'Rewarded', label: tx('Đã đăng ký & đã thưởng', 'Enrolled & rewarded') },
  { value: 'Rejected', label: tx('Đã từ chối', 'Rejected') },
]);

/* ---------- dữ liệu ---------- */
const stats = ref<EcReferralStats | null>(null);
const statsError = ref('');
const items = ref<EcReferral[]>([]);
const totalCount = ref(0);
const listError = ref('');
const loading = ref(false);
const statusFilter = ref<string | undefined>(undefined);
const page = ref(1);
const pageSize = ref(20);

const kpis = computed(() => {
  const s = stats.value ?? {};
  const total = num(s.total);
  const converted = num(s.converted);
  const rate = total > 0 ? `${((converted / total) * 100).toFixed(1).replace(/\.0$/, '')}%` : '—';
  return [
    { key: 'total', title: tx('Tổng lượt giới thiệu', 'Total referrals'), value: fmtNum(total),
      sub: tx(`Tỉ lệ chuyển đổi ${rate}`, `Conversion rate ${rate}`), color: '#1677ff' },
    { key: 'pending', title: tx('Chờ xác nhận', 'Pending'), value: fmtNum(s.pending),
      sub: tx('Cần xác nhận đăng ký', 'Awaiting enrollment confirmation'),
      color: num(s.pending) ? '#d48806' : '#389e0d' },
    { key: 'converted', title: tx('Đã chuyển đổi', 'Converted'), value: fmtNum(converted),
      sub: tx('Bạn được giới thiệu đã đăng ký', 'Referred friends enrolled'), color: '#389e0d' },
    { key: 'rewarded', title: tx('Đã thưởng', 'Rewarded'), value: fmtNum(s.rewarded),
      sub: tx('Lượt đã trao linh thạch', 'Rewards granted'), color: '#722ed1' },
    { key: 'rejected', title: tx('Đã từ chối', 'Rejected'), value: fmtNum(s.rejected),
      sub: tx('Không đủ điều kiện thưởng', 'Not eligible for reward'),
      color: num(s.rejected) ? '#cf1322' : undefined },
    { key: 'stones', title: tx('Tổng linh thạch đã thưởng', 'Total spirit stones rewarded'),
      value: fmtNum(s.totalRewardSpiritStones),
      sub: tx('Cộng dồn mọi lượt giới thiệu', 'Across all referrals'), color: '#d48806' },
  ];
});
const topReferrers = computed(() => (stats.value?.topReferrers ?? []).map((r, i) => ({
  key: `${i}-${r.referrerName ?? ''}`,
  rank: i + 1,
  referrerName: String(r.referrerName ?? '').trim() || tx('Học viên', 'Student'),
  convertedCount: num(r.convertedCount),
  totalRewardSpiritStones: num(r.totalRewardSpiritStones),
})));

async function loadStats() {
  statsError.value = '';
  try { stats.value = await api.referralStats(); }
  catch (e) {
    stats.value = null;
    statsError.value = ecErrorMessage(e,
      tx('Không tải được thống kê giới thiệu', 'Failed to load referral stats'));
  }
}
async function loadList() {
  listError.value = '';
  try {
    const res = await api.referralAdmin({
      skipCount: (page.value - 1) * pageSize.value,
      maxResultCount: pageSize.value,
      status: statusFilter.value || undefined,
    });
    items.value = res.items ?? [];
    totalCount.value = num(res.totalCount);
  } catch (e) {
    items.value = []; totalCount.value = 0;
    listError.value = ecErrorMessage(e,
      tx('Không tải được danh sách giới thiệu', 'Failed to load referrals'));
  }
}
async function loadAll() {
  loading.value = true;
  try { await Promise.all([loadStats(), loadList()]); }
  finally { loading.value = false; }
}
async function onFilterChange() {
  page.value = 1;
  loading.value = true;
  try { await loadList(); } finally { loading.value = false; }
}
function onTableChange(pagination: any) {
  page.value = pagination?.current ?? 1;
  pageSize.value = pagination?.pageSize ?? 20;
  onFilterChangePage();
}
async function onFilterChangePage() {
  loading.value = true;
  try { await loadList(); } finally { loading.value = false; }
}
onMounted(loadAll);

/* ---------- xác nhận đăng ký & thưởng / từ chối ---------- */
// Linh thạch thưởng mỗi lượt convert — khớp ReferralRules.RewardPerConversion
// ở backend; lượt Pending có rewardSpiritStones=0 nên modal không dùng field đó.
const REWARD_PER_CONVERSION = 100;
const convertOpen = ref(false);
const convertSaving = ref(false);
const convertTarget = ref<EcReferral | null>(null);
const convertNote = ref('');
function openConvert(r: EcReferral) {
  convertTarget.value = r;
  convertNote.value = '';
  convertOpen.value = true;
}
async function submitConvert() {
  const target = convertTarget.value;
  if (!target) return;
  convertSaving.value = true;
  try {
    const res = await api.convertReferral(target.id, convertNote.value.trim() || undefined);
    const stones = num(res.rewardSpiritStones ?? target.rewardSpiritStones);
    if (res.alreadyRewarded) {
      message.warning(tx(
        `Lượt giới thiệu này đã được thưởng trước đó (${fmtNum(stones)} linh thạch) — không thưởng trùng.`,
        `This referral was already rewarded (${fmtNum(stones)} spirit stones) — no duplicate reward.`));
    } else {
      message.success(tx(
        `Đã xác nhận đăng ký và thưởng ${fmtNum(stones)} linh thạch cho ${target.referrerName ?? 'người giới thiệu'}.`,
        `Enrollment confirmed; ${fmtNum(stones)} spirit stones rewarded to ${target.referrerName ?? 'the referrer'}.`));
    }
    convertOpen.value = false;
    await loadAll();
  } catch (e) {
    message.error(ecErrorMessage(e,
      tx('Không xác nhận được lượt giới thiệu', 'Failed to confirm referral')));
  } finally { convertSaving.value = false; }
}

const rejectOpen = ref(false);
const rejectSaving = ref(false);
const rejectTarget = ref<EcReferral | null>(null);
const rejectForm = reactive({ reason: '' });
function openReject(r: EcReferral) {
  rejectTarget.value = r;
  rejectForm.reason = '';
  rejectOpen.value = true;
}
async function submitReject() {
  const target = rejectTarget.value;
  if (!target) return;
  const reason = rejectForm.reason.trim();
  if (!reason) {
    message.warning(tx('Vui lòng nhập lý do từ chối.', 'Please enter a rejection reason.'));
    return;
  }
  rejectSaving.value = true;
  try {
    await api.rejectReferral(target.id, reason);
    message.success(tx(
      `Đã từ chối lượt giới thiệu của ${target.referrerName ?? 'học viên'}.`,
      `Referral from ${target.referrerName ?? 'the student'} rejected.`));
    rejectOpen.value = false;
    await loadAll();
  } catch (e) {
    message.error(ecErrorMessage(e,
      tx('Không từ chối được lượt giới thiệu', 'Failed to reject referral')));
  } finally { rejectSaving.value = false; }
}

const topColumns = computed(() => [
  { title: tx('Hạng', 'Rank'), key: 'rank', width: 80 },
  { title: tx('Người giới thiệu', 'Referrer'), key: 'referrerName', width: 260 },
  { title: tx('Bạn đã đăng ký', 'Friends enrolled'), key: 'convertedCount', width: 170 },
  { title: tx('Linh thạch đã nhận', 'Spirit stones earned'), key: 'totalRewardSpiritStones', width: 200 },
]); // tổng 710
const columns = computed(() => [
  { title: tx('Mã giới thiệu', 'Code'), key: 'code', width: 150 },
  { title: tx('Người giới thiệu', 'Referrer'), key: 'referrerName', width: 190 },
  { title: tx('Bạn được giới thiệu', 'Referred friend'), key: 'referred', width: 220 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 210 },
  { title: tx('Thưởng (linh thạch)', 'Reward (spirit stones)'), key: 'rewardSpiritStones', width: 170 },
  { title: tx('Ngày giới thiệu', 'Referred at'), key: 'creationTime', width: 170 },
  { title: tx('Ngày chuyển đổi', 'Converted at'), key: 'convertedTime', width: 170 },
  { title: 'Lead', key: 'leadId', width: 130 },
  // Không fixed cột Thao tác: tránh đè cột ở màn hẹp (bài học B3), bảng scroll ngang.
  { title: t('actions'), key: 'actions', width: 300 },
]); // tổng 1710
const medal = (rank: number) =>
  rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
</script>

<template>
  <Space wrap style="margin-bottom: 12px">
    <Select v-model:value="statusFilter" allow-clear style="width: 260px"
      :placeholder="tx('Tất cả trạng thái', 'All statuses')"
      :options="statusOptions" @change="onFilterChange" />
    <Button :loading="loading" @click="loadAll">{{ t('refresh') }}</Button>
    <span style="color: #888">
      {{ tx('Xác nhận khi bạn được giới thiệu đã đăng ký học để thưởng linh thạch cho người giới thiệu.',
        'Confirm once the referred friend enrolls to reward the referrer with spirit stones.') }}
    </span>
  </Space>

  <Alert v-if="statsError" type="warning" show-icon style="margin-bottom: 12px"
    :message="tx('Chưa tải được thống kê giới thiệu', 'Referral stats unavailable')"
    :description="statsError">
    <template #action><Button size="small" @click="loadAll">{{ t('retry') }}</Button></template>
  </Alert>
  <Alert v-if="listError" type="error" show-icon style="margin-bottom: 12px"
    :message="tx('Không tải được danh sách giới thiệu', 'Failed to load referrals')"
    :description="listError">
    <template #action><Button size="small" @click="loadAll">{{ t('retry') }}</Button></template>
  </Alert>

  <Spin :spinning="loading">
    <Row :gutter="[12, 12]" style="margin-bottom: 16px">
      <Col v-for="k in kpis" :key="k.key" :xs="12" :sm="8" :lg="4">
        <Card size="small">
          <Statistic :title="k.title" :value="k.value"
            :value-style="k.color ? { color: k.color } : undefined" />
          <div style="color: #888; font-size: 12px">{{ k.sub }}</div>
        </Card>
      </Col>
    </Row>

    <Card size="small" style="margin-bottom: 16px"
      :title="tx('Top người giới thiệu', 'Top referrers')">
      <Table :data-source="topReferrers" :columns="topColumns" size="small" row-key="key"
        :scroll="{ x: 710 }" :pagination="false">
        <template #emptyText>
          <Empty :description="tx('Chưa có học viên nào giới thiệu bạn đăng ký thành công.',
            'No successful referrals yet.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'rank'">
            <strong>{{ medal(record.rank) }} #{{ record.rank }}</strong>
          </template>
          <template v-else-if="column.key === 'referrerName'">
            <strong>{{ record.referrerName }}</strong>
          </template>
          <template v-else-if="column.key === 'convertedCount'">
            {{ fmtNum(record.convertedCount) }} {{ tx('bạn', 'friends') }}
          </template>
          <template v-else-if="column.key === 'totalRewardSpiritStones'">
            <strong>{{ fmtNum(record.totalRewardSpiritStones) }}</strong>
            {{ tx('linh thạch', 'spirit stones') }}
          </template>
        </template>
      </Table>
    </Card>

    <Card size="small" :title="tx('Danh sách lượt giới thiệu', 'Referrals')">
      <Table :data-source="items" :columns="columns" size="small" row-key="id"
        :scroll="{ x: 1710 }"
        :pagination="{
          current: page, pageSize, total: totalCount, showSizeChanger: true,
          showTotal: (n: number) => `${t('total')}: ${n}`,
        }"
        @change="onTableChange">
        <template #emptyText>
          <Empty :description="statusFilter
            ? tx('Không có lượt giới thiệu nào ở trạng thái này.', 'No referrals in this status.')
            : tx('Chưa có lượt giới thiệu nào. Học viên chia sẻ mã giới thiệu cho bạn bè sẽ xuất hiện tại đây.',
              'No referrals yet. Referrals appear here once students share their code.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'code'">
            <Tag v-if="record.code" color="blue">{{ record.code }}</Tag>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'referrerName'">
            <strong>{{ displayValue(record.referrerName) }}</strong>
          </template>
          <template v-else-if="column.key === 'referred'">
            <div><strong>{{ displayValue(record.referredName) }}</strong></div>
            <div style="color: #888; font-size: 12px">
              {{ tx('SĐT', 'Phone') }}: {{ displayValue(record.referredPhoneMasked) }}
            </div>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag :color="statusMeta(record.status).color">
              {{ tx(statusMeta(record.status).vi, statusMeta(record.status).en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'rewardSpiritStones'">
            <strong>{{ fmtNum(record.rewardSpiritStones) }}</strong>
            {{ tx('linh thạch', 'spirit stones') }}
          </template>
          <template v-else-if="column.key === 'creationTime'">
            {{ fmtDateTime(record.creationTime) }}
          </template>
          <template v-else-if="column.key === 'convertedTime'">
            {{ fmtDateTime(record.convertedTime) }}
          </template>
          <template v-else-if="column.key === 'leadId'">
            <Tag v-if="record.leadId" color="cyan" :title="record.leadId">
              {{ tx('Đã tạo lead', 'Lead created') }}
            </Tag>
            <span v-else style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space v-if="record.status === 'Pending'" wrap>
              <Button size="small" type="primary" @click="openConvert(record as EcReferral)">
                {{ tx('Xác nhận đăng ký & thưởng', 'Confirm enrollment & reward') }}
              </Button>
              <Button size="small" danger @click="openReject(record as EcReferral)">
                {{ tx('Từ chối', 'Reject') }}
              </Button>
            </Space>
            <span v-else-if="record.status === 'Rewarded'" style="color: #389e0d">
              {{ tx(`Đã thưởng ${fmtNum(record.rewardSpiritStones)} linh thạch`,
                `${fmtNum(record.rewardSpiritStones)} spirit stones rewarded`) }}
            </span>
            <span v-else style="color: #999">—</span>
          </template>
        </template>
      </Table>
    </Card>
  </Spin>

  <!-- Xác nhận đăng ký & thưởng -->
  <Modal v-model:open="convertOpen" :confirm-loading="convertSaving"
    :title="tx('Xác nhận đăng ký & thưởng', 'Confirm enrollment & reward')"
    :ok-text="tx('Xác nhận & thưởng', 'Confirm & reward')" :cancel-text="t('cancel')"
    @ok="submitConvert">
    <Alert type="info" show-icon style="margin-bottom: 12px"
      :message="tx(
        `Xác nhận bạn ${convertTarget?.referredName ?? ''} đã đăng ký học? Hệ thống sẽ thưởng ${fmtNum(REWARD_PER_CONVERSION)} linh thạch cho ${convertTarget?.referrerName ?? 'người giới thiệu'}. Nếu đã thưởng trước đó, hệ thống sẽ báo và không thưởng trùng.`,
        `Confirm that ${convertTarget?.referredName ?? 'the referred friend'} has enrolled? ${fmtNum(REWARD_PER_CONVERSION)} spirit stones will be rewarded to ${convertTarget?.referrerName ?? 'the referrer'}. Already-rewarded referrals are not rewarded twice.`)" />
    <p v-if="convertTarget" style="margin-bottom: 12px">
      {{ tx('Mã giới thiệu', 'Code') }}: <Tag color="blue">{{ displayValue(convertTarget.code) }}</Tag>
      · {{ tx('SĐT bạn được giới thiệu', 'Referred phone') }}:
      {{ displayValue(convertTarget.referredPhoneMasked) }}
    </p>
    <Form layout="vertical">
      <FormItem :label="tx('Ghi chú (không bắt buộc)', 'Note (optional)')">
        <Textarea v-model:value="convertNote" :rows="3"
          :placeholder="tx('VD: Đã đóng học phí khóa IELTS Foundation, lớp tối T3/T5…',
            'E.g. Paid tuition for IELTS Foundation, Tue/Thu evening class…')" />
      </FormItem>
    </Form>
  </Modal>

  <!-- Từ chối kèm lý do -->
  <Modal v-model:open="rejectOpen" :confirm-loading="rejectSaving"
    :title="tx('Từ chối lượt giới thiệu', 'Reject referral')"
    :ok-text="tx('Từ chối', 'Reject')" :cancel-text="t('cancel')"
    :ok-button-props="{ danger: true, disabled: !rejectForm.reason.trim() }"
    @ok="submitReject">
    <p v-if="rejectTarget">
      {{ tx('Người giới thiệu', 'Referrer') }}: <strong>{{ displayValue(rejectTarget.referrerName) }}</strong>
      · {{ tx('Bạn được giới thiệu', 'Referred friend') }}:
      <strong>{{ displayValue(rejectTarget.referredName) }}</strong>
      ({{ displayValue(rejectTarget.referredPhoneMasked) }})
    </p>
    <Form layout="vertical">
      <FormItem :label="tx('Lý do từ chối', 'Rejection reason')" required>
        <Textarea v-model:value="rejectForm.reason" :rows="3"
          :placeholder="tx('VD: Bạn được giới thiệu chưa đăng ký / đã là học viên cũ / trùng lượt giới thiệu…',
            'E.g. Friend has not enrolled / already a student / duplicate referral…')" />
      </FormItem>
    </Form>
  </Modal>
</template>
