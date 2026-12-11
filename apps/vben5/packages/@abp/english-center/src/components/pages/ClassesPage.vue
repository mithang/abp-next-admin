<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, reactive, ref } from 'vue';
import { Alert, Button, Card, Form, FormItem, Input, Modal, Spin, TabPane, Tabs, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const week = ref<any>(null); const loading = ref(false); const error = ref('');
const genOpen = ref(false); const gen = reactive({ classId: '', startDate: '', endDate: '', weekdays: 'Mon,Wed,Fri', startTime: '18:00', endTime: '19:30' });
const reschedOpen = ref(false); const reschedRow = ref<EcRecord | null>(null);
const resched = reactive({ startTime: '', endTime: '' });
async function loadWeek() {
  loading.value = true; error.value = '';
  try { week.value = await api.weekSchedule(); }
  catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
async function generate(reload?: () => void) {
  try {
    await api.generateSessions({ ...gen, weekdays: gen.weekdays.split(',').map((s) => s.trim()) });
    message.success('Đã sinh lịch học / Sessions generated'); genOpen.value = false; reload?.(); await loadWeek();
  } catch (e) { message.error(ecErrorMessage(e)); }
}
async function doReschedule(reload?: () => void) {
  try {
    await api.rescheduleSession(reschedRow.value!.id!, resched.startTime, resched.endTime || undefined);
    message.success(t('saved')); reschedOpen.value = false; reload?.();
  } catch (e) { message.error(ecErrorMessage(e)); }
}
async function cancel(record: EcRecord, reload: () => void) {
  try { await api.cancelSession(record.id!); message.success('Đã hủy buổi học'); reload(); }
  catch (e) { message.error(ecErrorMessage(e)); }
}
onMounted(loadWeek);
</script>
<template>
  <Card :title="t('classes')" :bordered="false">
    <Tabs>
      <TabPane key="classes" tab="Lớp học">
        <EcResourcePage resource="classes" title="Lớp học" permission-feature="Classes"
          :columns="[col('name','Tên lớp','Class'), col('code','Mã','Code'), col('courseName','Khóa học','Course'), col('teacherName','Giáo viên','Teacher'), col('branchName','Cơ sở','Branch'), col('roomName','Phòng','Room'), col('studentCount','Sĩ số','Students'), col('status','Trạng thái','Status',{tag:true})]"
          :fields="[fld('name','Tên lớp','Class name',{required:true}), fld('code','Mã lớp','Code'), fld('courseId','ID khóa học','Course ID'), fld('teacherId','ID giáo viên','Teacher ID'), fld('branchId','ID cơ sở','Branch ID'), fld('roomId','ID phòng','Room ID'), fld('capacity','Sĩ số tối đa','Capacity',{type:'number'}), fld('startDate','Ngày bắt đầu','Start date',{type:'date'}), fld('endDate','Ngày kết thúc','End date',{type:'date'}), fld('status','Trạng thái','Status',{type:'select',options:opts(['Planned','Ongoing','Finished','Cancelled'])})]" />
      </TabPane>
      <TabPane key="sessions" tab="Buổi học / Sinh lịch">
        <EcResourcePage resource="sessions" title="Buổi học" permission-feature="Sessions"
          :columns="[col('className','Lớp','Class'), col('startTime','Bắt đầu','Start',{date:true}), col('endTime','Kết thúc','End',{date:true}), col('teacherName','Giáo viên','Teacher'), col('roomName','Phòng','Room'), col('status','Trạng thái','Status',{tag:true})]"
          :fields="[fld('classId','ID lớp','Class ID'), fld('teacherId','ID giáo viên','Teacher ID'), fld('roomId','ID phòng','Room ID'), fld('startTime','Bắt đầu','Start',{type:'datetime'}), fld('endTime','Kết thúc','End',{type:'datetime'}), fld('topic','Chủ đề buổi học','Topic')]">
          <template #toolbar="{ reload }">
            <Button type="primary" v-access:code="['EnglishCenter.Sessions.Create']"
              @click="genOpen = true; (generate as any).reload = reload">Sinh lịch lặp</Button>
          </template>
          <template #row-actions="{ record, reload }">
            <Button size="small" v-access:code="['EnglishCenter.Sessions.Edit']"
              @click="reschedRow = record; reschedOpen = true; (doReschedule as any).reload = reload">Dời lịch</Button>
            <Button size="small" danger v-access:code="['EnglishCenter.Sessions.Edit']" @click="cancel(record, reload)">Hủy buổi</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <TabPane key="week" tab="Lịch tuần">
        <Alert v-if="error" type="error" show-icon :message="error">
          <template #action><Button size="small" @click="loadWeek">{{ t('retry') }}</Button></template>
        </Alert>
        <Spin :spinning="loading"><EcDataView :data="week" /></Spin>
      </TabPane>
    </Tabs>
    <Modal v-model:open="genOpen" title="Sinh lịch học lặp (chống trùng GV/phòng)" :ok-text="t('save')"
      :cancel-text="t('cancel')" @ok="generate((generate as any).reload)">
      <Form layout="vertical">
        <FormItem label="ID lớp"><Input v-model:value="gen.classId" /></FormItem>
        <FormItem label="Từ ngày"><Input v-model:value="gen.startDate" placeholder="2026-12-14" /></FormItem>
        <FormItem label="Đến ngày"><Input v-model:value="gen.endDate" placeholder="2027-03-31" /></FormItem>
        <FormItem label="Thứ trong tuần"><Input v-model:value="gen.weekdays" placeholder="Mon,Wed,Fri" /></FormItem>
        <FormItem label="Giờ bắt đầu"><Input v-model:value="gen.startTime" /></FormItem>
        <FormItem label="Giờ kết thúc"><Input v-model:value="gen.endTime" /></FormItem>
      </Form>
    </Modal>
    <Modal v-model:open="reschedOpen" title="Dời buổi học" :ok-text="t('save')" :cancel-text="t('cancel')"
      @ok="doReschedule((doReschedule as any).reload)">
      <Form layout="vertical">
        <FormItem label="Thời gian bắt đầu mới"><Input v-model:value="resched.startTime" placeholder="2026-12-15T18:00:00" /></FormItem>
        <FormItem label="Thời gian kết thúc mới"><Input v-model:value="resched.endTime" placeholder="2026-12-15T19:30:00" /></FormItem>
      </Form>
    </Modal>
  </Card>
</template>
