<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Spin, TabPane, Tabs } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import EcDataView from '../EcDataView.vue';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const kinds = [
  { key: 'overview', tab: 'Tổng quan' }, { key: 'revenue', tab: 'Doanh thu / Công nợ' },
  { key: 'attendance', tab: 'Chuyên cần' }, { key: 'at-risk', tab: 'Nguy cơ nghỉ học' },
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
        <TabPane v-for="k in kinds" :key="k.key" :tab="k.tab">
          <Alert v-if="errors[k.key]" type="error" show-icon :message="errors[k.key]">
            <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
          </Alert>
          <EcDataView v-else :data="data[k.key]" />
        </TabPane>
      </Tabs>
    </Spin>
  </Card>
</template>
