<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Spin, TabPane, Tabs } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import EcDataView from '../EcDataView.vue';
import AtRiskTab from './AtRiskTab.vue';
import CertificatesTab from './CertificatesTab.vue';
import ParentReportsTab from './ParentReportsTab.vue';

const { t, isEn } = useEcI18n(); const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
const kinds = [
  { key: 'overview', tab: () => tx('Tổng quan', 'Overview') },
  { key: 'revenue', tab: () => tx('Doanh thu / Công nợ', 'Revenue / Debt') },
  { key: 'attendance', tab: () => tx('Chuyên cần', 'Attendance') },
] as const;
const data = ref<Record<string, any>>({}); const errors = ref<Record<string, string>>({});
const loading = ref(false);
async function load() {
  loading.value = true;
  await Promise.all(kinds.map(async ({ key }) => {
    try { data.value[key] = await api.reports(key); errors.value[key] = ''; }
    catch (e) { errors.value[key] = ecErrorMessage(e, t('error')); }
  }));
  loading.value = false;
}
onMounted(load);
</script>
<template>
  <Card :title="t('reports')" :bordered="false">
    <template #extra><Button @click="load">{{ t('refresh') }}</Button></template>
    <Spin :spinning="loading">
      <Tabs>
        <TabPane v-for="k in kinds" :key="k.key" :tab="k.tab()">
          <Alert v-if="errors[k.key]" type="error" show-icon :message="errors[k.key]">
            <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
          </Alert>
          <EcDataView v-else :data="data[k.key]" />
        </TabPane>
        <!-- B8: nguy cơ bỏ học + việc chăm sóc, thay tab at-risk generic cũ. -->
        <TabPane key="at-risk" :tab="tx('Nguy cơ bỏ học', 'Dropout risk')">
          <AtRiskTab />
        </TabPane>
        <!-- B10: chứng chỉ hoàn thành khóa + bảng điểm, tái dùng trang Báo cáo. -->
        <TabPane key="certificates"
          :tab="tx('Chứng chỉ & bảng điểm', 'Certificates & transcript')">
          <CertificatesTab />
        </TabPane>
        <!-- B7: báo cáo phụ huynh tuần/tháng, tái dùng trang Báo cáo, không thêm menu/route. -->
        <TabPane key="parent-periodic"
          :tab="tx('Báo cáo phụ huynh tuần/tháng', 'Parent weekly/monthly reports')">
          <ParentReportsTab />
        </TabPane>
      </Tabs>
    </Spin>
  </Card>
</template>
