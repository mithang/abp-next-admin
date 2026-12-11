<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { EcColumn, EcField, EcRecord } from '../types';
import { onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Empty, Form, FormItem, Input, InputNumber, Modal,
  Pagination, Popconfirm, Select, Space, Spin, Switch, Table, Tag, Textarea, message,
} from 'ant-design-vue';
import { displayValue, ecErrorMessage, formatDate, formatMoney, useEnglishCenterApi } from '../api';
import { useEcI18n } from '../locales';

const props = withDefaults(defineProps<{
  resource: string; title: string; columns: EcColumn[]; fields?: EcField[];
  permissionFeature?: string; readonly?: boolean; extraParams?: Record<string, any>;
}>(), { fields: () => [], readonly: false });
const emit = defineEmits<{ changed: [] }>();
const { t, label } = useEcI18n();
const api = useEnglishCenterApi();
const rows = ref<EcRecord[]>([]); const total = ref(0);
const page = ref(1); const pageSize = ref(20);
const loading = ref(false); const error = ref(''); const filter = ref('');
const modalOpen = ref(false); const saving = ref(false); const editingId = ref<string | null>(null);
const form = reactive<Record<string, any>>({});

async function load() {
  loading.value = true; error.value = '';
  try {
    const res = await api.list(props.resource, {
      skipCount: (page.value - 1) * pageSize.value, maxResultCount: pageSize.value,
      filter: filter.value || undefined, ...props.extraParams,
    });
    rows.value = res.items; total.value = res.totalCount;
  } catch (e) { error.value = ecErrorMessage(e, t('error')); rows.value = []; }
  finally { loading.value = false; }
}
function openCreate() {
  editingId.value = null;
  for (const k of Object.keys(form)) delete form[k];
  for (const f of props.fields) form[f.key] = f.type === 'switch' ? false : undefined;
  modalOpen.value = true;
}
function openEdit(row: EcRecord) {
  editingId.value = row.id ?? null;
  for (const k of Object.keys(form)) delete form[k];
  for (const f of props.fields) {
    const v = row[f.key];
    form[f.key] = f.type === 'json' && v !== undefined && typeof v !== 'string' ? JSON.stringify(v, null, 2) : v;
  }
  modalOpen.value = true;
}
async function save() {
  saving.value = true;
  try {
    const data: EcRecord = {};
    for (const f of props.fields) {
      let v = form[f.key];
      if (v === '' || v === undefined) continue;
      if (f.type === 'json' && typeof v === 'string') { try { v = JSON.parse(v); } catch { /* giữ chuỗi */ } }
      data[f.key] = v;
    }
    if (editingId.value) await api.crud(props.resource).update(editingId.value, data);
    else await api.crud(props.resource).create(data);
    message.success(t('saved')); modalOpen.value = false; await load(); emit('changed');
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { saving.value = false; }
}
async function remove(row: EcRecord) {
  try { await api.crud(props.resource).remove(row.id!); message.success(t('deleted')); await load(); emit('changed'); }
  catch (e) { message.error(ecErrorMessage(e)); }
}
const perm = (action: string) => props.permissionFeature ? [`EnglishCenter.${props.permissionFeature}.${action}`] : undefined;
onMounted(load);
defineExpose({ load });
</script>

<template>
  <div>
    <Space wrap style="margin-bottom: 12px">
      <Input v-model:value="filter" :placeholder="t('search')" allow-clear style="width: 260px"
        @press-enter="page = 1; load()" />
      <Button @click="page = 1; load()">{{ t('search') }}</Button>
      <Button @click="load">{{ t('refresh') }}</Button>
      <Button v-if="!readonly && fields.length" type="primary" v-access:code="perm('Create')" @click="openCreate">
        {{ t('create') }}
      </Button>
      <slot name="toolbar" :reload="load" />
      <span>{{ t('total') }}: {{ total }}</span>
    </Space>
    <Alert v-if="error" type="error" show-icon :message="error" style="margin-bottom: 12px">
      <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
    </Alert>
    <Spin :spinning="loading">
      <Empty v-if="!loading && !error && rows.length === 0" :description="t('empty')" />
      <Table v-else :data-source="rows" :pagination="false" row-key="id" size="middle" :scroll="{ x: 'max-content' }">
        <Table.Column v-for="c in columns" :key="c.key" :title="label(c.label)" :width="c.width">
          <template #default="{ record }">
            <Tag v-if="c.tag && record[c.key] !== undefined">{{ displayValue(record[c.key]) }}</Tag>
            <span v-else-if="c.money">{{ formatMoney(record[c.key]) }}</span>
            <span v-else-if="c.date">{{ formatDate(record[c.key]) }}</span>
            <span v-else>{{ displayValue(record[c.key]) }}</span>
          </template>
        </Table.Column>
        <!-- Không fixed cột Thao tác: tránh đè cột nội dung ở 1440px (bài học B3), bảng scroll ngang khi hẹp. -->
        <Table.Column :title="t('actions')" :width="230">
          <template #default="{ record }">
            <Space wrap>
              <slot name="row-actions" :record="record" :reload="load" />
              <Button v-if="!readonly && fields.length" size="small" v-access:code="perm('Edit')" @click="openEdit(record)">{{ t('edit') }}</Button>
              <Popconfirm v-if="!readonly" :title="t('confirmDelete')" @confirm="remove(record)">
                <Button size="small" danger v-access:code="perm('Delete')">{{ t('delete') }}</Button>
              </Popconfirm>
            </Space>
          </template>
        </Table.Column>
      </Table>
    </Spin>
    <Pagination v-if="total > pageSize" v-model:current="page" v-model:page-size="pageSize" :total="total"
      show-size-changer style="margin-top: 12px" @change="load" />
    <Modal v-model:open="modalOpen" :title="`${editingId ? t('edit') : t('create')} — ${title}`"
      :confirm-loading="saving" :ok-text="t('save')" :cancel-text="t('cancel')" width="720px" @ok="save">
      <Form layout="vertical">
        <FormItem v-for="f in fields" :key="f.key" :label="label(f.label)" :required="f.required">
          <Textarea v-if="f.type === 'textarea' || f.type === 'json'" v-model:value="form[f.key]" :rows="f.type === 'json' ? 5 : 3"
            :placeholder="f.placeholder" />
          <InputNumber v-else-if="f.type === 'number' || f.type === 'money'" v-model:value="form[f.key]" style="width: 100%" />
          <Select v-else-if="f.type === 'select'" v-model:value="form[f.key]" allow-clear style="width: 100%"
            :options="(f.options ?? []).map((o) => ({ label: label(o.label), value: o.value as string | number }))" />
          <Switch v-else-if="f.type === 'switch'" v-model:checked="form[f.key]" />
          <Input v-else v-model:value="form[f.key]" :type="f.type === 'password' ? 'password' : 'text'"
            :placeholder="f.placeholder || (f.type === 'datetime' ? '2026-12-11T18:00:00' : f.type === 'date' ? '2026-12-11' : '')" />
        </FormItem>
      </Form>
    </Modal>
  </div>
</template>
