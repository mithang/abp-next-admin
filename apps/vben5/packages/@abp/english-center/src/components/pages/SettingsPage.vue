<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, reactive, ref } from 'vue';
import { Alert, Button, Card, Form, FormItem, Input, InputNumber, Spin, Switch, TabPane, Tabs, Textarea, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import GoLiveTab from './GoLiveTab.vue';

const props = withDefaults(defineProps<{ gamificationOnly?: boolean }>(), { gamificationOnly: false });
/** B17: tab "Sẵn sàng go-live" nằm trong trang Cấu hình; bản gamificationOnly giữ nguyên 1 pane. */
const activeTab = ref('settings');
const { t } = useEcI18n(); const api = useEnglishCenterApi();
const loading = ref(false); const saving = ref(false); const error = ref('');
const form = reactive<Record<string, any>>({});
/** Trường cấu hình mặc định (payment/Zalo/AI/tim/thú cưng) — backend trả thêm sẽ tự hiện. */
const KNOWN: Record<string, string> = {
  paymentProvider: 'Nhà cung cấp thanh toán', vietQrBankCode: 'Mã ngân hàng VietQR',
  vietQrAccountNumber: 'Số tài khoản VietQR', vietQrAccountName: 'Tên tài khoản VietQR',
  vnpayMerchantId: 'VNPay Merchant ID', momoPartnerCode: 'MoMo Partner Code',
  zaloOaId: 'Zalo OA ID', zaloTemplateId: 'Zalo ZNS Template ID',
  aiProvider: 'Nhà cung cấp AI', aiModel: 'Model AI', aiMonthlyQuota: 'Hạn mức AI/tháng',
  maxHearts: 'Số tim tối đa', heartRefillMinutes: 'Phút hồi 1 tim', rewardVideoHearts: 'Tim thưởng xem video',
  gemsPerStar: 'Linh thạch / sao', petFeedCost: 'Chi phí cho thú cưng ăn',
};
const GAME_KEYS = ['maxHearts', 'heartRefillMinutes', 'rewardVideoHearts', 'gemsPerStar', 'petFeedCost',
  'levels', 'pets', 'levelThresholds', 'petCatalog'];
const isSecret = (k: string) => /secret|password|token|apiKey|private/i.test(k);
const keys = () => {
  const all = [...new Set([...Object.keys(KNOWN), ...Object.keys(form)])];
  return props.gamificationOnly ? all.filter((k) => GAME_KEYS.includes(k) || /heart|pet|level|gem|streak/i.test(k)) : all;
};
async function load() {
  loading.value = true; error.value = '';
  try {
    const data = await api.getSettings();
    for (const k of Object.keys(form)) delete form[k];
    Object.assign(form, data ?? {});
    for (const k of Object.keys(KNOWN)) if (!(k in form)) form[k] = undefined;
    for (const k of Object.keys(form)) if (isSecret(k)) form[k] = ''; // không hiển thị secret
  } catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
async function save() {
  saving.value = true;
  try {
    const data: Record<string, any> = {};
    for (const [k, v] of Object.entries(form)) {
      if (v === undefined || v === '') continue;
      if (typeof v === 'string' && (v.startsWith('[') || v.startsWith('{'))) {
        try { data[k] = JSON.parse(v); continue; } catch { /* giữ chuỗi */ }
      }
      data[k] = v;
    }
    await api.updateSettings(data);
    message.success(t('saved'));
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { saving.value = false; }
}
onMounted(load);
</script>
<template>
  <Card :title="gamificationOnly ? 'Cấu hình tim / cấp bậc / thú cưng' : t('settings')" :bordered="false">
    <template #extra>
      <template v-if="gamificationOnly || activeTab === 'settings'">
        <Button @click="load">{{ t('refresh') }}</Button>
        <Button type="primary" :loading="saving" v-access:code="['EnglishCenter.Settings.Edit']"
          style="margin-left: 8px" @click="save">{{ t('save') }}</Button>
      </template>
    </template>
    <Tabs v-model:active-key="activeTab" :tab-bar-style="gamificationOnly ? { display: 'none' } : undefined">
      <TabPane key="settings" :tab="t('settings')">
    <Alert v-if="error" type="error" show-icon :message="error" style="margin-bottom: 12px">
      <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
    </Alert>
    <Alert type="info" show-icon style="margin-bottom: 12px"
      message="Secret (API key/token) không hiển thị lại; để trống nếu không đổi. Cấp bậc 1–12 và danh mục thú cưng sửa qua trường JSON levels/pets nếu backend trả về." />
    <Spin :spinning="loading">
      <Form layout="vertical">
        <FormItem v-for="k in keys()" :key="k" :label="KNOWN[k] ? `${KNOWN[k]} (${k})` : k">
          <Switch v-if="typeof form[k] === 'boolean'" v-model:checked="form[k]" />
          <InputNumber v-else-if="typeof form[k] === 'number'" v-model:value="form[k]" style="width: 100%" />
          <Textarea v-else-if="form[k] && typeof form[k] === 'object'" :rows="6"
            :value="JSON.stringify(form[k], null, 2)" @update:value="(v: string) => (form[k] = v)" />
          <Input v-else v-model:value="form[k]" :type="isSecret(k) ? 'password' : 'text'"
            :placeholder="isSecret(k) ? '•••••• (để trống nếu không đổi)' : ''" />
        </FormItem>
      </Form>
    </Spin>
      </TabPane>
      <TabPane v-if="!gamificationOnly" key="go-live" :tab="t('goLive')">
        <GoLiveTab />
      </TabPane>
    </Tabs>
  </Card>
</template>
