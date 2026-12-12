<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * League tuần (B13) — tab trong trang Vận hành Gamification, cạnh Bảng xếp hạng.
 * Contract: GET league/admin/standings?weekStartDate=yyyy-MM-dd
 *   -> { weekStartDate, weekEndDate, totalParticipants,
 *        entries: [{ rank, userId, displayName, weeklyXp, tier, tierNameVi }] }
 * Field có thể thiếu một phần nên mọi chỗ đọc đều phòng thủ (fallback rank theo
 * vị trí, XP = 0, tên = "Học viên", hạng đấu suy từ tier/tierNameVi).
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Input, Row, Space, Spin, Statistic, Table, Tag,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcLeagueEntry, EcLeagueStandings } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

/** Số suất thăng hạng mỗi tuần (vùng xanh trên bảng). */
const PROMOTION_SLOTS = 5;

/* ---------- tuần (Thứ Hai -> Chủ Nhật) ---------- */
function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // 0 = Thứ Hai
  x.setDate(x.getDate() - dow);
  return x;
}
function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function fmtDate(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v.length <= 10 ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN');
}

const thisMonday = mondayOf(new Date());
const weekStart = ref<Date>(thisMonday);
const isCurrentWeek = computed(() => toIsoDate(weekStart.value) === toIsoDate(thisMonday));
const weekInput = computed({
  get: () => toIsoDate(weekStart.value),
  set: (v: string) => {
    if (!v) return;
    const d = new Date(`${v}T00:00:00`);
    if (!Number.isNaN(d.getTime())) { weekStart.value = mondayOf(d); load(); }
  },
});
function shiftWeek(delta: number) {
  const d = new Date(weekStart.value);
  d.setDate(d.getDate() + delta * 7);
  weekStart.value = d;
  load();
}
function goThisWeek() { weekStart.value = mondayOf(new Date()); load(); }

/* ---------- dữ liệu ---------- */
const data = ref<EcLeagueStandings | null>(null);
const loading = ref(false);
const error = ref('');
const search = ref('');

interface Row {
  key: string; rank: number; displayName: string; weeklyXp: number;
  tierLabel: string; tierColor: string; promoted: boolean;
}

/** Màu badge theo tên hạng đấu (vi/en/số) — hạng lạ dùng màu mặc định. */
const TIER_COLORS: [RegExp, string][] = [
  [/đồng|bronze/i, 'orange'],
  [/bạc|silver/i, 'default'],
  [/vàng|gold/i, 'gold'],
  [/bạch kim|platinum/i, 'cyan'],
  [/kim cương|diamond/i, 'blue'],
  [/cao thủ|master/i, 'purple'],
  [/huyền thoại|legend|champion|vô địch/i, 'magenta'],
];
function tierOf(e: EcLeagueEntry): { label: string; color: string } {
  const label = String(e.tierNameVi ?? e.tier ?? '').trim()
    || tx('Chưa xếp hạng', 'Unranked');
  const hit = TIER_COLORS.find(([re]) => re.test(label));
  return { label, color: hit ? hit[1] : 'geekblue' };
}

const rows = computed<Row[]>(() => {
  const entries = data.value?.entries ?? [];
  return entries.map((e, i) => {
    const rank = Number.isFinite(Number(e.rank)) && Number(e.rank) > 0
      ? Number(e.rank) : i + 1;
    const xp = Number(e.weeklyXp ?? (e as any).xp ?? 0);
    const tier = tierOf(e);
    return {
      key: String(e.userId ?? `${rank}-${e.displayName ?? i}`),
      rank,
      displayName: String(e.displayName ?? '').trim() || tx('Học viên', 'Student'),
      weeklyXp: Number.isFinite(xp) ? xp : 0,
      tierLabel: tier.label,
      tierColor: tier.color,
      promoted: rank <= PROMOTION_SLOTS,
    };
  }).sort((a, b) => a.rank - b.rank || b.weeklyXp - a.weeklyXp);
});
const visibleRows = computed(() => {
  const q = search.value.trim().toLowerCase();
  return q ? rows.value.filter((r) => r.displayName.toLowerCase().includes(q)) : rows.value;
});

const participants = computed(() =>
  Number.isFinite(Number(data.value?.totalParticipants))
    ? Number(data.value?.totalParticipants) : rows.value.length);
const totalXp = computed(() => rows.value.reduce((s, r) => s + r.weeklyXp, 0));
const top1 = computed(() => rows.value[0] ?? null);
const promotionCount = computed(() => rows.value.filter((r) => r.promoted).length);
const weekLabel = computed(() => {
  const start = data.value?.weekStartDate || toIsoDate(weekStart.value);
  const endDate = new Date(weekStart.value);
  endDate.setDate(endDate.getDate() + 6);
  const end = data.value?.weekEndDate || toIsoDate(endDate);
  return `${fmtDate(start)} – ${fmtDate(end)}`;
});
/** Phân bố hạng đấu trong tuần (chip tổng quan). */
const tierDistribution = computed(() => {
  const map = new Map<string, { label: string; color: string; count: number }>();
  for (const r of rows.value) {
    const cur = map.get(r.tierLabel);
    if (cur) cur.count += 1;
    else map.set(r.tierLabel, { label: r.tierLabel, color: r.tierColor, count: 1 });
  }
  return [...map.values()];
});

const kpis = computed(() => [
  {
    title: tx('Học viên tham gia tuần', 'Participants this week'),
    value: participants.value, color: '#1677ff',
  },
  {
    title: tx('Tổng XP trong tuần', 'Total weekly XP'),
    value: totalXp.value, color: '#722ed1',
  },
  {
    title: tx('Dẫn đầu tuần (Top 1)', 'Weekly leader (Top 1)'),
    value: top1.value ? top1.value.displayName : '—',
    suffix: top1.value ? `${top1.value.weeklyXp.toLocaleString('vi-VN')} XP` : undefined,
    color: '#d48806',
  },
  {
    title: tx(`Suất thăng hạng (Top ${PROMOTION_SLOTS})`, `Promotion slots (Top ${PROMOTION_SLOTS})`),
    value: promotionCount.value, color: '#389e0d',
  },
]);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    data.value = await api.leagueAdminStandings(toIsoDate(weekStart.value));
  } catch (e) {
    data.value = null;
    error.value = ecErrorMessage(e,
      tx('Không tải được bảng League tuần', 'Failed to load weekly league standings'));
  } finally { loading.value = false; }
}
onMounted(load);

const columns = computed(() => [
  { title: tx('Hạng', 'Rank'), key: 'rank', width: 90 },
  { title: tx('Học viên', 'Student'), key: 'student', width: 280 },
  { title: tx('Hạng đấu', 'Tier'), key: 'tier', width: 180 },
  { title: tx('XP tuần này', 'Weekly XP'), key: 'xp', width: 160 },
  { title: tx('Vùng thăng hạng', 'Promotion zone'), key: 'zone', width: 200 },
]); // tổng 910
const medal = (rank: number) =>
  rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
function rowClass(record: Row) {
  return record.promoted ? 'ec-league-promoted' : '';
}
</script>

<template>
  <Space wrap style="margin-bottom: 12px">
    <Button @click="shiftWeek(-1)">{{ tx('‹ Tuần trước', '‹ Previous week') }}</Button>
    <Input v-model:value="weekInput" type="date" style="width: 180px"
      :aria-label="tx('Chọn ngày bất kỳ trong tuần', 'Pick any day in the week')" />
    <Button :disabled="isCurrentWeek" @click="shiftWeek(1)">
      {{ tx('Tuần sau ›', 'Next week ›') }}
    </Button>
    <Button :type="isCurrentWeek ? 'default' : 'primary'" @click="goThisWeek">
      {{ tx('Tuần này', 'This week') }}
    </Button>
    <Tag :color="isCurrentWeek ? 'green' : 'default'">
      {{ tx('Tuần', 'Week') }} {{ weekLabel }}{{ isCurrentWeek ? tx(' (tuần hiện tại)', ' (current)') : '' }}
    </Tag>
    <Button :loading="loading" @click="load">{{ t('refresh') }}</Button>
  </Space>

  <Alert v-if="error" type="error" show-icon :message="error">
    <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
  </Alert>

  <Spin v-else :spinning="loading">
    <Row :gutter="[12, 12]">
      <Col v-for="k in kpis" :key="k.title" :xs="24" :sm="12" :lg="6">
        <Card size="small">
          <Statistic :title="k.title" :value="k.value" :suffix="k.suffix"
            :value-style="{ color: k.color }" />
        </Card>
      </Col>
    </Row>

    <Alert type="info" show-icon style="margin: 12px 0"
      :message="tx(
        `Top ${PROMOTION_SLOTS} cuối tuần được thăng hạng đấu (vùng xanh). Xếp hạng theo XP học viên kiếm được trong tuần ${weekLabel}.`,
        `Top ${PROMOTION_SLOTS} at week end are promoted to the next tier (green zone), ranked by XP earned during ${weekLabel}.`)" />

    <Space v-if="tierDistribution.length" wrap style="margin-bottom: 12px">
      <span style="color: #666">{{ tx('Phân bố hạng đấu:', 'Tier distribution:') }}</span>
      <Tag v-for="d in tierDistribution" :key="d.label" :color="d.color">
        {{ d.label }}: {{ d.count }}
      </Tag>
    </Space>

    <div style="margin-bottom: 12px">
      <Input v-model:value="search" allow-clear style="width: 300px"
        :placeholder="tx('Tìm học viên trong bảng League…', 'Search student in league…')" />
    </div>

    <Table :data-source="visibleRows" :columns="columns" size="small" row-key="key"
      :scroll="{ x: 910 }" :row-class-name="rowClass"
      :pagination="{ pageSize: 20, showTotal: (total: number) => `${t('total')}: ${total}` }">
      <template #emptyText>
        <Empty :description="search.trim()
          ? tx('Không tìm thấy học viên nào khớp từ khóa trong tuần này.',
            'No student matches your search this week.')
          : tx('Tuần này chưa có học viên nào kiếm XP để vào bảng League. Học viên học bài/làm nhiệm vụ sẽ tự xuất hiện tại đây.',
            'No student has earned XP this week yet. Students appear here once they study.')" />
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'rank'">
          <strong style="font-size: 15px">
            {{ medal(record.rank) }} #{{ record.rank }}
          </strong>
        </template>
        <template v-else-if="column.key === 'student'">
          <strong>{{ record.displayName }}</strong>
        </template>
        <template v-else-if="column.key === 'tier'">
          <Tag :color="record.tierColor">{{ record.tierLabel }}</Tag>
        </template>
        <template v-else-if="column.key === 'xp'">
          <strong>{{ record.weeklyXp.toLocaleString('vi-VN') }}</strong> XP
        </template>
        <template v-else-if="column.key === 'zone'">
          <Tag v-if="record.promoted" color="green">
            {{ tx('▲ Vùng thăng hạng', '▲ Promotion zone') }}
          </Tag>
          <span v-else style="color: #999">—</span>
        </template>
      </template>
    </Table>
  </Spin>
</template>

<style>
/* Vùng thăng hạng Top 5: nền xanh nhạt để admin quét mắt nhanh. */
.ec-league-promoted > td { background: rgba(82, 196, 26, 0.10) !important; }
</style>
