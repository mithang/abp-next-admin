<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Spin, Tabs, TabPane } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import EcDataView from '../EcDataView.vue';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const loading = ref(false); const error = ref('');
const dashboard = ref<any>(null); const funnel = ref<any>(null); const atRisk = ref<any>(null);
async function load() {
  loading.value = true; error.value = '';
  try {
    const [d, f, r] = await Promise.allSettled([api.dashboardAdmin(), api.funnel(), api.reports('at-risk')]);
    if (d.status === 'fulfilled') dashboard.value = d.value; else throw d.reason;
    funnel.value = f.status === 'fulfilled' ? f.value : null;
    atRisk.value = r.status === 'fulfilled' ? r.value : null;
  } catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
onMounted(load);
</script>
<template>
  <Card :title="t('dashboard')" :bordered="false">
    <template #extra><Button @click="load">{{ t('refresh') }}</Button></template>
    <Alert v-if="error" type="error" show-icon :message="error">
      <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
    </Alert>
    <Spin :spinning="loading">
      <Tabs>
        <TabPane key="overview" :tab="t('dashboard')"><EcDataView :data="dashboard" /></TabPane>
        <TabPane key="funnel" tab="Funnel CRM"><EcDataView :data="funnel" /></TabPane>
        <TabPane key="risk" tab="Nguy cơ nghỉ học / At risk"><EcDataView :data="atRisk" /></TabPane>
      </Tabs>
    </Spin>
  </Card>
</template>
