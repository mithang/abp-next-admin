<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed, onMounted, ref } from 'vue';
import { Alert, Button, Card, Col, Empty, Row, Select, Spin, TabPane, Tabs, Tag, message } from 'ant-design-vue';
import { displayValue, ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import { LEAD_STAGES, type EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const leads = ref<EcRecord[]>([]); const funnel = ref<any>(null);
const loading = ref(false); const error = ref('');
const stageOf = (l: EcRecord) => l.stage ?? l.status ?? l.pipelineStage ?? 'New';
const stages = computed(() => [...new Set([...LEAD_STAGES, ...leads.value.map(stageOf)])]);
const byStage = (s: string) => leads.value.filter((l) => stageOf(l) === s);
async function load() {
  loading.value = true; error.value = '';
  try {
    leads.value = (await api.list('leads', { maxResultCount: 200 })).items;
    funnel.value = await api.funnel().catch(() => null);
  } catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
async function move(lead: EcRecord, stage: string) {
  try { await api.moveLeadStage(lead.id!, stage); message.success(t('saved')); await load(); }
  catch (e) { message.error(ecErrorMessage(e)); }
}
async function convert(record: EcRecord, reload: () => void) {
  try { await api.convertAppointment(record.id!); message.success('Đã chuyển thành học viên / Converted to student'); reload(); await load(); }
  catch (e) { message.error(ecErrorMessage(e)); }
}
onMounted(load);
const leadCols = [col('fullName', 'Họ tên', 'Full name'), col('name', 'Tên', 'Name'), col('phoneNumber', 'Điện thoại', 'Phone'),
  col('email', 'Email', 'Email'), col('source', 'Nguồn', 'Source', { tag: true }), col('stage', 'Giai đoạn', 'Stage', { tag: true }),
  col('status', 'Trạng thái', 'Status', { tag: true }), col('branchName', 'Cơ sở', 'Branch'), col('createdAt', 'Ngày tạo', 'Created', { date: true })];
const leadFields = [fld('fullName', 'Họ tên', 'Full name', { required: true }), fld('phoneNumber', 'Điện thoại', 'Phone'),
  fld('email', 'Email', 'Email'), fld('source', 'Nguồn', 'Source'), fld('stage', 'Giai đoạn', 'Stage', { type: 'select', options: opts([...LEAD_STAGES]) }),
  fld('branchId', 'ID cơ sở', 'Branch ID'), fld('note', 'Ghi chú', 'Note', { type: 'textarea' })];
const apptCols = [col('leadName', 'Khách hàng', 'Lead'), col('fullName', 'Họ tên', 'Full name'), col('type', 'Loại', 'Type', { tag: true }),
  col('scheduledAt', 'Thời gian', 'Scheduled at', { date: true }), col('startTime', 'Bắt đầu', 'Start', { date: true }),
  col('status', 'Trạng thái', 'Status', { tag: true }), col('branchName', 'Cơ sở', 'Branch')];
const apptFields = [fld('leadId', 'ID lead', 'Lead ID'), fld('fullName', 'Họ tên', 'Full name'), fld('phoneNumber', 'Điện thoại', 'Phone'),
  fld('type', 'Loại (Test/Trial)', 'Type', { type: 'select', options: opts(['PlacementTest', 'TrialClass', 'Consultation']) }),
  fld('scheduledAt', 'Thời gian hẹn', 'Scheduled at', { type: 'datetime' }), fld('branchId', 'ID cơ sở', 'Branch ID'),
  fld('note', 'Ghi chú', 'Note', { type: 'textarea' })];
</script>
<template>
  <Card :title="t('crm')" :bordered="false">
    <template #extra><Button @click="load">{{ t('refresh') }}</Button></template>
    <Tabs>
      <TabPane key="kanban" tab="Pipeline / Kanban">
        <Alert v-if="error" type="error" show-icon :message="error">
          <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
        </Alert>
        <Spin :spinning="loading">
          <Empty v-if="!loading && !leads.length" :description="t('empty')" />
          <Row v-else :gutter="[10, 10]" style="flex-wrap: nowrap; overflow-x: auto">
            <Col v-for="s in stages" :key="s" style="min-width: 240px; flex: 1">
              <Card size="small" :title="`${s} (${byStage(s).length})`">
                <Card v-for="lead in byStage(s)" :key="lead.id" size="small" style="margin-bottom: 8px">
                  <div><strong>{{ displayValue(lead.fullName ?? lead.name) }}</strong></div>
                  <div>{{ displayValue(lead.phoneNumber ?? lead.phone) }}</div>
                  <Tag v-if="lead.source">{{ lead.source }}</Tag>
                  <Select :value="stageOf(lead)" size="small" style="width: 100%; margin-top: 6px"
                    :options="opts(stages)" @change="(v: any) => move(lead, v)" />
                </Card>
                <Empty v-if="!byStage(s).length" :description="t('empty')" />
              </Card>
            </Col>
          </Row>
        </Spin>
      </TabPane>
      <TabPane key="leads" tab="Lead">
        <EcResourcePage resource="leads" title="Lead" :columns="leadCols" :fields="leadFields"
          permission-feature="Leads" @changed="load" />
      </TabPane>
      <TabPane key="appointments" tab="Lịch test / Học thử">
        <EcResourcePage resource="appointments" title="Lịch hẹn" :columns="apptCols" :fields="apptFields"
          permission-feature="Appointments">
          <template #row-actions="{ record, reload }">
            <Button size="small" type="primary" v-access:code="['EnglishCenter.Appointments.Edit']"
              @click="convert(record, reload)">Chuyển thành HV</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <TabPane key="funnel" tab="Funnel"><EcDataView :data="funnel" /></TabPane>
    </Tabs>
  </Card>
</template>
