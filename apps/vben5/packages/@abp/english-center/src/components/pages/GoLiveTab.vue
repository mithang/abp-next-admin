<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * B17 — Tab "Sẵn sàng go-live" trong trang Cấu hình (Settings) English Center.
 * Gọi GET api/english-center/go-live/status, code phòng thủ: field thiếu hoặc
 * đổi tên nhẹ (alias) vẫn hiển thị được; API chưa có/lỗi thì báo tiếng Việt
 * thân thiện và vẫn cho dùng checklist thủ công (lưu localStorage).
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Checkbox, Col, Empty, Progress, Row, Space, Spin, Statistic, Tag,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcGoLiveCheck, EcGoLiveSeverity, EcGoLiveStatus } from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const loading = ref(false);
const error = ref('');
const status = ref<EcGoLiveStatus | null>(null);
const loadedAt = ref<Date | null>(null);

/** Lấy field đầu tiên có giá trị trong các alias (phòng backend đổi tên nhẹ). */
const pick = (obj: any, keys: string[]) => {
  for (const k of keys) if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k];
  return undefined;
};
const asBool = (v: any): boolean | undefined => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    if (/^(true|yes|1|configured|enabled)$/i.test(v)) return true;
    if (/^(false|no|0|notconfigured|disabled)$/i.test(v.replace(/[\s_-]/g, ''))) return false;
  }
  if (v && typeof v === 'object') {
    return asBool(pick(v, ['configured', 'isConfigured', 'enabled', 'isEnabled', 'ready', 'value']));
  }
  return undefined;
};

const environment = computed<string | undefined>(() => {
  const v = pick(status.value, ['environment', 'environmentName', 'env', 'aspNetCoreEnvironment']);
  return v === undefined ? undefined : String(v);
});
const isProduction = computed(() => asBool(pick(status.value, ['isProduction'])) ?? /prod/i.test(environment.value ?? ''));
const extraStats = computed(() => [
  { label: tx('Chi nhánh', 'Branches'), value: pick(status.value, ['branchCount']) },
  { label: tx('Học viên', 'Students'), value: pick(status.value, ['studentCount']) },
  { label: tx('Tài khoản demo', 'Demo accounts'), value: pick(status.value, ['demoUserCount']) },
].filter((x) => x.value !== undefined));
const checkedAt = computed(() => {
  const v = pick(status.value, ['checkedAt', 'checkedTime']);
  const d = v ? new Date(v) : loadedAt.value;
  return d && !Number.isNaN(d.getTime()) ? d : null;
});
const seedDemoEnabled = computed(() =>
  asBool(pick(status.value, ['seedDemoDataEnabled', 'seedDemoEnabled', 'demoDataEnabled', 'seedDemoData'])));
const demoPasswordDefault = computed(() =>
  asBool(pick(status.value, ['demoPasswordIsDefault', 'isDemoPasswordDefault', 'defaultDemoPassword', 'demoPasswordDefault'])));

const INTEGRATIONS: { key: string; aliases: string[]; vi: string; en: string; hintVi: string; hintEn: string }[] = [
  { key: 'vietQr', aliases: ['vietQr', 'vietQR', 'vietqr'], vi: 'VietQR (thu học phí)', en: 'VietQR (tuition)', hintVi: 'Tài khoản ngân hàng nhận chuyển khoản', hintEn: 'Bank account for transfers' },
  { key: 'zalo', aliases: ['zalo', 'zaloOa', 'zaloZns'], vi: 'Zalo OA / ZNS', en: 'Zalo OA / ZNS', hintVi: 'Nhắn phụ huynh qua Zalo', hintEn: 'Parent messaging via Zalo' },
  { key: 'ai', aliases: ['ai', 'aiProvider'], vi: 'AI (phát âm / viết)', en: 'AI (pronunciation / writing)', hintVi: 'Khóa nhà cung cấp AI', hintEn: 'AI provider key' },
  { key: 'vnPay', aliases: ['vnPay', 'vnpay', 'vnPAY'], vi: 'VNPay', en: 'VNPay', hintVi: 'Cổng thanh toán VNPay', hintEn: 'VNPay gateway' },
  { key: 'moMo', aliases: ['moMo', 'momo', 'moMO'], vi: 'MoMo', en: 'MoMo', hintVi: 'Cổng thanh toán MoMo', hintEn: 'MoMo gateway' },
  { key: 'aiSpeech', aliases: ['aiSpeech', 'aiSpeechConfigured'], vi: 'AI giọng nói', en: 'AI speech', hintVi: 'Nhận diện/tổng hợp giọng nói', hintEn: 'Speech recognition / TTS' },
  { key: 'push', aliases: ['push', 'pushNotification', 'pushNotifications', 'fcm'], vi: 'Thông báo đẩy (push)', en: 'Push notifications', hintVi: 'Push cho app học viên/phụ huynh', hintEn: 'Push for student/parent app' },
];
const integrations = computed(() => {
  const raw = pick(status.value, ['integrations', 'integration', 'configuredIntegrations']) ?? {};
  const known = INTEGRATIONS.map((i) => ({
    key: i.key, label: tx(i.vi, i.en), hint: tx(i.hintVi, i.hintEn),
    configured: asBool(pick(raw, i.aliases) ?? pick(status.value, [...i.aliases, `${i.key}Configured`])),
  }));
  const knownKeys = new Set(INTEGRATIONS.flatMap((i) => i.aliases));
  const extra = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.keys(raw) : [])
    .filter((k) => !knownKeys.has(k))
    .map((k) => ({ key: k, label: k, hint: '', configured: asBool(raw[k]) }));
  return [...known, ...extra];
});

const normSeverity = (v: any): EcGoLiveSeverity => {
  const s = String(v ?? '').toLowerCase().replace(/[\s_-]/g, '');
  if (['ok', 'pass', 'passed', 'success', 'healthy', 'ready', 'good'].includes(s)) return 'ok';
  if (['blocker', 'blocked', 'error', 'fail', 'failed', 'failure', 'critical', 'danger'].includes(s)) return 'blocker';
  return 'warn'; // warn/warning/unknown đều cần chú ý
};
interface ViewCheck { key: string; severity: EcGoLiveSeverity; rawSeverity: string; title: string; detail: string; hint: string }
const checks = computed<ViewCheck[]>(() => {
  const raw = pick(status.value, ['checks', 'checklist', 'items', 'results']);
  if (!Array.isArray(raw)) return [];
  const order: Record<EcGoLiveSeverity, number> = { blocker: 0, warn: 1, ok: 2 };
  return raw.map((c: EcGoLiveCheck, idx: number) => ({
    key: String(pick(c, ['key', 'code', 'id']) ?? `check-${idx}`),
    severity: normSeverity(pick(c, ['severity', 'level', 'status'])),
    rawSeverity: String(pick(c, ['severity', 'level', 'status']) ?? ''),
    title: String(pick(c, isEn.value
      ? ['titleEn', 'titleVi', 'title', 'name', 'label']
      : ['titleVi', 'titleEn', 'title', 'name', 'label']) ?? pick(c, ['key', 'code']) ?? tx('Mục kiểm tra', 'Check')),
    detail: String(pick(c, isEn.value
      ? ['detailEn', 'messageEn', 'detailVi', 'messageVi', 'detail', 'message', 'description']
      : ['detailVi', 'messageVi', 'detailEn', 'messageEn', 'detail', 'message', 'description']) ?? ''),
    hint: String(pick(c, isEn.value ? ['hintEn', 'hintVi', 'hint'] : ['hintVi', 'hintEn', 'hint']) ?? ''),
  })).sort((a, b) => order[a.severity] - order[b.severity]);
});
const counts = computed(() => ({
  ok: checks.value.filter((c) => c.severity === 'ok').length,
  warn: checks.value.filter((c) => c.severity === 'warn').length,
  blocker: checks.value.filter((c) => c.severity === 'blocker').length,
}));
/** ready từ backend nếu có; thiếu thì suy từ checks (không blocker = sẵn sàng). */
const ready = computed<boolean | undefined>(() => {
  const v = asBool(pick(status.value, ['ready', 'overallReady', 'isReady', 'readyForGoLive', 'goLiveReady']));
  if (v !== undefined) return v;
  if (checks.value.length) return counts.value.blocker === 0;
  return undefined;
});
const SEVERITY_META: Record<EcGoLiveSeverity, { color: string; alert: 'success' | 'warning' | 'error'; vi: string; en: string }> = {
  ok: { color: 'green', alert: 'success', vi: 'Đạt', en: 'OK' },
  warn: { color: 'orange', alert: 'warning', vi: 'Cảnh báo', en: 'Warning' },
  blocker: { color: 'red', alert: 'error', vi: 'Chặn go-live', en: 'Blocker' },
};

/** Checklist thủ công go-live — lưu localStorage trên trình duyệt này. */
const MANUAL: { key: string; vi: string; en: string; hintVi: string; hintEn: string }[] = [
  { key: 'domain', vi: 'Tên miền chính thức đã trỏ đúng máy chủ', en: 'Official domain points to the server', hintVi: 'Cả web học viên, admin và API', hintEn: 'Student web, admin and API' },
  { key: 'https', vi: 'HTTPS bật và chứng chỉ còn hạn', en: 'HTTPS enabled with a valid certificate', hintVi: 'Kiểm tra gia hạn tự động', hintEn: 'Check auto-renewal' },
  { key: 'backup', vi: 'Sao lưu cơ sở dữ liệu tự động + đã thử khôi phục', en: 'Automatic DB backup + restore tested', hintVi: 'Giữ bản sao ngoài máy chủ', hintEn: 'Keep an off-server copy' },
  { key: 'monitoring', vi: 'Giám sát lỗi / uptime và cảnh báo', en: 'Error / uptime monitoring and alerts', hintVi: 'Có người nhận cảnh báo ngoài giờ', hintEn: 'Someone receives off-hours alerts' },
  { key: 'admin-password', vi: 'Đã đổi mật khẩu admin và tài khoản demo', en: 'Admin and demo passwords changed', hintVi: 'Không dùng mật khẩu mặc định', hintEn: 'No default passwords' },
  { key: 'seed-demo-off', vi: 'Đã tắt SeedDemoData ở production', en: 'SeedDemoData disabled in production', hintVi: 'Tránh tạo lại dữ liệu mẫu', hintEn: 'Avoid re-creating sample data' },
  { key: 'branch-permissions', vi: 'Kiểm tra phân quyền theo chi nhánh', en: 'Branch-level permissions verified', hintVi: 'Nhân viên chỉ thấy chi nhánh của mình', hintEn: 'Staff only see their branch' },
];
const STORAGE_KEY = 'ec-go-live-manual-checklist-v1';
const manual = ref<Record<string, boolean>>({});
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  if (saved && typeof saved === 'object') manual.value = saved;
} catch { /* localStorage hỏng/không dùng được: bỏ qua */ }
const manualDone = computed(() => MANUAL.filter((m) => manual.value[m.key]).length);
const manualPercent = computed(() => Math.round((manualDone.value / MANUAL.length) * 100));
function toggleManual(key: string, checked: boolean) {
  manual.value = { ...manual.value, [key]: checked };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(manual.value)); } catch { /* bỏ qua */ }
}
function resetManual() {
  manual.value = {};
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* bỏ qua */ }
}

async function load() {
  loading.value = true; error.value = '';
  try {
    status.value = await api.goLiveStatus();
    loadedAt.value = new Date();
  } catch (e: any) {
    status.value = null;
    const httpStatus = e?.response?.status ?? e?.status;
    error.value = httpStatus === 404
      ? tx('API kiểm tra go-live chưa sẵn sàng trên máy chủ này (404). Checklist thủ công bên dưới vẫn dùng được; hãy thử tải lại sau khi backend cập nhật.',
        'The go-live status API is not available on this server yet (404). The manual checklist below still works; reload after the backend update.')
      : `${tx('Không tải được trạng thái go-live', 'Could not load go-live status')}: ${ecErrorMessage(e, t('error'))}`;
  } finally { loading.value = false; }
}
onMounted(load);
</script>
<template>
  <div>
    <Space style="margin-bottom: 12px" wrap>
      <Button type="primary" :loading="loading" @click="load">
        {{ tx('Tải lại trạng thái', 'Reload status') }}
      </Button>
      <span v-if="checkedAt" style="color: #888">
        {{ tx('Kiểm tra lúc', 'Checked at') }} {{ checkedAt.toLocaleString(isEn ? 'en-US' : 'vi-VN') }}
      </span>
    </Space>

    <Alert v-if="error" type="warning" show-icon :message="error" style="margin-bottom: 12px">
      <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
    </Alert>

    <Spin :spinning="loading">
      <!-- Banner tổng thể -->
      <Alert v-if="ready === true" type="success" show-icon style="margin-bottom: 12px"
        :message="tx('✅ Sẵn sàng go-live', '✅ Ready to go live')"
        :description="counts.warn
          ? tx(`Không còn mục chặn; còn ${counts.warn} cảnh báo nên xem lại trước khi mở bán.`,
              `No blockers left; ${counts.warn} warning(s) to review before launch.`)
          : tx('Mọi kiểm tra tự động đều đạt. Hoàn tất checklist thủ công bên dưới trước khi mở bán.',
              'All automated checks pass. Finish the manual checklist below before launch.')" />
      <Alert v-else-if="ready === false" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('⛔ Chưa sẵn sàng go-live', '⛔ Not ready to go live')"
        :description="tx(`Còn ${counts.blocker} mục chặn và ${counts.warn} cảnh báo cần xử lý (xem danh sách kiểm tra bên dưới).`,
          `${counts.blocker} blocker(s) and ${counts.warn} warning(s) to fix (see the checklist below).`)" />
      <Alert v-else-if="!error" type="info" show-icon style="margin-bottom: 12px"
        :message="tx('Chưa xác định được trạng thái sẵn sàng', 'Readiness unknown')"
        :description="tx('Máy chủ chưa trả về kết quả kiểm tra go-live. Hãy tải lại trạng thái hoặc kiểm tra cấu hình backend.',
          'The server returned no go-live checks yet. Reload the status or check the backend configuration.')" />

      <!-- Môi trường + seed demo -->
      <Row :gutter="[12, 12]" style="margin-bottom: 12px">
        <Col :xs="24" :md="8">
          <Card size="small" :title="tx('Môi trường', 'Environment')">
            <Tag v-if="environment" :color="isProduction ? 'green' : 'orange'">{{ environment }}</Tag>
            <span v-else>—</span>
            <div style="margin-top: 8px; color: #888">
              {{ isProduction
                ? tx('Đang chạy production.', 'Running in production.')
                : tx('Chưa phải production — kiểm tra lại trước khi mở bán thật.', 'Not production yet — re-check before real launch.') }}
            </div>
            <div v-if="extraStats.length" style="margin-top: 8px">
              <Tag v-for="x in extraStats" :key="x.label">{{ x.label }}: {{ x.value }}</Tag>
            </div>
          </Card>
        </Col>
        <Col :xs="24" :md="8">
          <Card size="small" :title="tx('Dữ liệu mẫu (SeedDemoData)', 'Demo data (SeedDemoData)')">
            <Tag v-if="seedDemoEnabled === true" color="red">{{ tx('Đang BẬT', 'ENABLED') }}</Tag>
            <Tag v-else-if="seedDemoEnabled === false" color="green">{{ tx('Đã tắt', 'Disabled') }}</Tag>
            <Tag v-else>{{ tx('Không rõ', 'Unknown') }}</Tag>
            <div style="margin-top: 8px; color: #888">
              {{ seedDemoEnabled
                ? tx('Phải tắt trước khi go-live để tránh dữ liệu mẫu lẫn dữ liệu thật.', 'Must be off before go-live so sample data never mixes with real data.')
                : tx('Không tự tạo dữ liệu mẫu khi khởi động.', 'No sample data is created on startup.') }}
            </div>
          </Card>
        </Col>
        <Col :xs="24" :md="8">
          <Card size="small" :title="tx('Mật khẩu demo mặc định', 'Default demo password')">
            <Tag v-if="demoPasswordDefault === true" color="red">{{ tx('Vẫn là mặc định', 'Still default') }}</Tag>
            <Tag v-else-if="demoPasswordDefault === false" color="green">{{ tx('Đã đổi', 'Changed') }}</Tag>
            <Tag v-else>{{ tx('Không rõ', 'Unknown') }}</Tag>
            <div style="margin-top: 8px; color: #888">
              {{ demoPasswordDefault
                ? tx('Đổi mật khẩu admin/demo ngay trước khi mở bán.', 'Change admin/demo passwords before launch.')
                : tx('Không còn dùng mật khẩu mặc định.', 'Default password is no longer in use.') }}
            </div>
          </Card>
        </Col>
      </Row>

      <!-- Tích hợp -->
      <Card size="small" :title="tx('Tích hợp đã / chưa cấu hình', 'Integrations configured / not configured')"
        style="margin-bottom: 12px">
        <Row :gutter="[12, 12]">
          <Col v-for="i in integrations" :key="i.key" :xs="24" :sm="12" :lg="8">
            <div style="display: flex; justify-content: space-between; gap: 8px">
              <span>
                <strong>{{ i.label }}</strong>
                <div v-if="i.hint" style="color: #888; font-size: 12px">{{ i.hint }}</div>
              </span>
              <Tag v-if="i.configured === true" color="green">{{ tx('Đã cấu hình', 'Configured') }}</Tag>
              <Tag v-else-if="i.configured === false" color="orange">{{ tx('Chưa cấu hình', 'Not configured') }}</Tag>
              <Tag v-else>{{ tx('Không rõ', 'Unknown') }}</Tag>
            </div>
          </Col>
        </Row>
      </Card>

      <!-- Checklist tự động từ backend -->
      <Card size="small" style="margin-bottom: 12px"
        :title="tx('Kiểm tra tự động từ máy chủ', 'Automated checks from the server')">
        <template #extra>
          <Space>
            <Tag color="red">{{ tx('Chặn', 'Blockers') }}: {{ counts.blocker }}</Tag>
            <Tag color="orange">{{ tx('Cảnh báo', 'Warnings') }}: {{ counts.warn }}</Tag>
            <Tag color="green">{{ tx('Đạt', 'OK') }}: {{ counts.ok }}</Tag>
          </Space>
        </template>
        <Empty v-if="!checks.length"
          :description="tx('Chưa có mục kiểm tra nào từ máy chủ', 'No checks returned by the server yet')" />
        <Alert v-for="c in checks" :key="c.key" show-icon style="margin-bottom: 8px"
          :type="SEVERITY_META[c.severity].alert" :message="c.title">
          <template #description>
            <Space wrap>
              <Tag :color="SEVERITY_META[c.severity].color">
                {{ tx(SEVERITY_META[c.severity].vi, SEVERITY_META[c.severity].en) }}
              </Tag>
              <span style="color: #888">{{ c.key }}</span>
            </Space>
            <div v-if="c.detail" style="margin-top: 4px">{{ c.detail }}</div>
            <div v-if="c.hint" style="margin-top: 2px; color: #888">💡 {{ c.hint }}</div>
          </template>
        </Alert>
      </Card>
    </Spin>

    <!-- Checklist thủ công (localStorage) -->
    <Card size="small" :title="tx('Checklist thủ công trước go-live', 'Manual pre-launch checklist')">
      <template #extra>
        <Button size="small" @click="resetManual">{{ tx('Đặt lại', 'Reset') }}</Button>
      </template>
      <Row :gutter="[12, 12]" align="middle" style="margin-bottom: 8px">
        <Col :xs="24" :md="6">
          <Statistic :title="tx('Đã hoàn tất', 'Completed')" :value="`${manualDone}/${MANUAL.length}`" />
        </Col>
        <Col :xs="24" :md="18">
          <Progress :percent="manualPercent" :status="manualPercent === 100 ? 'success' : 'active'" />
        </Col>
      </Row>
      <div v-for="m in MANUAL" :key="m.key" style="padding: 6px 0; border-bottom: 1px solid #f0f0f0">
        <Checkbox :checked="!!manual[m.key]"
          @update:checked="(v: boolean) => toggleManual(m.key, v)">
          <span :style="manual[m.key] ? 'text-decoration: line-through; color: #888' : ''">
            {{ tx(m.vi, m.en) }}
          </span>
        </Checkbox>
        <div style="margin-left: 24px; color: #888; font-size: 12px">{{ tx(m.hintVi, m.hintEn) }}</div>
      </div>
      <div style="margin-top: 8px; color: #888; font-size: 12px">
        {{ tx('Đánh dấu được lưu trên trình duyệt này (localStorage), không gửi lên máy chủ.',
          'Ticks are stored in this browser (localStorage), not sent to the server.') }}
      </div>
    </Card>
  </div>
</template>
