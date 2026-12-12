<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Select, Space, Spin, TabPane, Tabs } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import LeagueTab from './LeagueTab.vue';
import SettingsPage from './SettingsPage.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const board = ref<any>(null); const boardType = ref('stars');
const loading = ref(false); const error = ref('');
async function loadBoard() {
  loading.value = true; error.value = '';
  try { board.value = await api.leaderboards(boardType.value); }
  catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
onMounted(loadBoard);
</script>
<template>
  <Card :title="t('gamification')" :bordered="false">
    <Tabs>
      <TabPane key="config" tab="Cấp bậc / Thú cưng / Tim">
        <SettingsPage gamification-only />
      </TabPane>
      <TabPane key="achievements" tab="Thành tựu">
        <EcResourcePage resource="achievements" title="Thành tựu" permission-feature="Gamification"
          :columns="[col('name','Thành tựu','Achievement'), col('type','Loại','Type',{tag:true}), col('description','Mô tả','Description'), col('rewardGems','Linh thạch thưởng','Reward gems'), col('isActive','Hoạt động','Active')]"
          :fields="[fld('name','Tên thành tựu','Name',{required:true}), fld('type','Loại','Type',{type:'select',options:opts(['Streak','Stars','Lessons','Social'])}), fld('description','Mô tả','Description',{type:'textarea'}), fld('threshold','Ngưỡng đạt','Threshold',{type:'number'}), fld('rewardGems','Linh thạch thưởng','Reward gems',{type:'number'}), fld('icon','Biểu tượng','Icon'), fld('isActive','Hoạt động','Active',{type:'switch'})]" />
      </TabPane>
      <TabPane key="leaderboard" tab="Bảng xếp hạng">
        <Space style="margin-bottom: 12px">
          <Select v-model:value="boardType" style="width: 200px" @change="loadBoard"
            :options="[{label:'Theo sao',value:'stars'},{label:'Theo ngày học',value:'days'},{label:'Bạn bè',value:'friends'}]" />
          <Button @click="loadBoard">{{ t('refresh') }}</Button>
        </Space>
        <Alert v-if="error" type="error" show-icon :message="error">
          <template #action><Button size="small" @click="loadBoard">{{ t('retry') }}</Button></template>
        </Alert>
        <Spin :spinning="loading"><EcDataView :data="board" /></Spin>
      </TabPane>
      <TabPane key="league" tab="League tuần">
        <LeagueTab />
      </TabPane>
    </Tabs>
  </Card>
</template>
