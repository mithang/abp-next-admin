<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed } from 'vue';
import { Card, Col, Descriptions, Empty, Row, Statistic, Table } from 'ant-design-vue';
import { displayValue, formatMoney } from '../api';
import { useEcI18n } from '../locales';

defineOptions({ name: 'EcDataView' });
const props = defineProps<{ data: any; title?: string }>();
const { t } = useEcI18n();
const isMoneyKey = (k: string) => /revenue|amount|debt|tuition|salary|payroll|price|balance|thu|no/i.test(k);
const entries = computed<[string, any][]>(() =>
  props.data && typeof props.data === 'object' && !Array.isArray(props.data) ? Object.entries(props.data) : []);
const scalars = computed(() => entries.value.filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v)));
const arrays = computed(() => entries.value.filter(([, v]) => Array.isArray(v) && v.length));
const objects = computed(() => entries.value.filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)));
const tableCols = (arr: any[]) => {
  const keys = [...new Set(arr.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : ['value'])))].slice(0, 8);
  return keys.map((k) => ({ title: k, dataIndex: k, key: k }));
};
</script>

<template>
  <div>
    <Empty v-if="!data || (Array.isArray(data) && !data.length) || (!Array.isArray(data) && !entries.length)"
      :description="t('empty')" />
    <Table v-else-if="Array.isArray(data)" :data-source="data" :columns="tableCols(data)" :pagination="false"
      size="small" :scroll="{ x: 'max-content' }">
      <template #bodyCell="{ column, text }">
        {{ isMoneyKey(String(column.key)) ? formatMoney(text) : displayValue(text) }}
      </template>
    </Table>
    <template v-else>
      <Row :gutter="[12, 12]">
        <Col v-for="[k, v] in scalars" :key="k" :xs="12" :sm="8" :lg="6">
          <Card size="small">
            <Statistic :title="k" :value="isMoneyKey(k) ? formatMoney(v) : displayValue(v)" />
          </Card>
        </Col>
      </Row>
      <Card v-for="[k, v] in objects" :key="k" size="small" :title="k" style="margin-top: 12px">
        <EcDataView :data="v" />
      </Card>
      <Card v-for="[k, v] in arrays" :key="k" size="small" :title="`${k} (${v.length})`" style="margin-top: 12px">
        <Table v-if="v[0] && typeof v[0] === 'object'" :data-source="v" :columns="tableCols(v)"
          :pagination="false" size="small" :scroll="{ x: 'max-content' }">
          <template #bodyCell="{ text }">{{ displayValue(text) }}</template>
        </Table>
        <Descriptions v-else :column="2" size="small">
          <Descriptions.Item v-for="(item, i) in v" :key="i" :label="String(Number(i) + 1)">{{ displayValue(item) }}</Descriptions.Item>
        </Descriptions>
      </Card>
    </template>
  </div>
</template>
