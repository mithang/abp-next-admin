<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref } from 'vue';
import { Button, Card, Form, FormItem, Input, Modal, Spin, TabPane, Tabs, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const overview = ref<any>(null); const overviewOpen = ref(false); const loading = ref(false);
const linkOpen = ref(false); const linkStudent = ref<EcRecord | null>(null);
const parentId = ref(''); const relation = ref('Mother');
async function showOverview(row: EcRecord) {
  overviewOpen.value = true; loading.value = true; overview.value = null;
  try { overview.value = await api.studentOverview(row.id!); }
  catch (e) { message.error(ecErrorMessage(e)); }
  finally { loading.value = false; }
}
async function link() {
  try {
    await api.linkParent(linkStudent.value!.id!, parentId.value, relation.value);
    message.success(t('saved')); linkOpen.value = false;
  } catch (e) { message.error(ecErrorMessage(e)); }
}
const personCols = [col('fullName', 'Họ tên', 'Full name'), col('name', 'Tên', 'Name'), col('userName', 'Tài khoản', 'Username'),
  col('email', 'Email', 'Email'), col('phoneNumber', 'Điện thoại', 'Phone'), col('branchName', 'Cơ sở', 'Branch'),
  col('status', 'Trạng thái', 'Status', { tag: true }), col('level', 'Trình độ', 'Level', { tag: true })];
const studentFields = [fld('fullName', 'Họ tên', 'Full name', { required: true }), fld('userName', 'Tài khoản', 'Username'),
  fld('email', 'Email', 'Email'), fld('phoneNumber', 'Điện thoại', 'Phone'), fld('dateOfBirth', 'Ngày sinh', 'Date of birth', { type: 'date' }),
  fld('branchId', 'ID cơ sở', 'Branch ID'), fld('level', 'Trình độ CEFR', 'CEFR level', { type: 'select', options: opts(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) }),
  fld('goal', 'Mục tiêu', 'Goal'), fld('status', 'Trạng thái', 'Status', { type: 'select', options: opts(['Active', 'Paused', 'Graduated', 'Dropped']) })];
const parentFields = [fld('fullName', 'Họ tên', 'Full name', { required: true }), fld('userName', 'Tài khoản', 'Username'),
  fld('email', 'Email', 'Email'), fld('phoneNumber', 'Điện thoại', 'Phone'), fld('zaloId', 'Zalo ID', 'Zalo ID'),
  fld('address', 'Địa chỉ', 'Address')];
const teacherFields = [fld('fullName', 'Họ tên', 'Full name', { required: true }), fld('userName', 'Tài khoản', 'Username'),
  fld('email', 'Email', 'Email'), fld('phoneNumber', 'Điện thoại', 'Phone'), fld('branchId', 'ID cơ sở', 'Branch ID'),
  fld('specialty', 'Chuyên môn', 'Specialty'), fld('hourlyRate', 'Lương/giờ', 'Hourly rate', { type: 'money' }),
  fld('sessionRate', 'Lương/buổi', 'Session rate', { type: 'money' })];
</script>
<template>
  <Card :title="t('students')" :bordered="false">
    <Tabs>
      <TabPane key="students" tab="Học viên 360°">
        <EcResourcePage resource="students" title="Học viên" :columns="personCols" :fields="studentFields" permission-feature="Students">
          <template #row-actions="{ record }">
            <Button size="small" @click="showOverview(record)">360°</Button>
            <Button size="small" v-access:code="['EnglishCenter.Students.Edit']"
              @click="linkStudent = record; linkOpen = true">Liên kết PH</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <TabPane key="parents" tab="Phụ huynh">
        <EcResourcePage resource="parents" title="Phụ huynh" :columns="personCols" :fields="parentFields" permission-feature="Parents" />
      </TabPane>
      <TabPane key="teachers" tab="Giáo viên">
        <EcResourcePage resource="teachers" title="Giáo viên" :columns="[...personCols, col('hourlyRate', 'Lương/giờ', 'Hourly rate', { money: true })]"
          :fields="teacherFields" permission-feature="Teachers" />
      </TabPane>
    </Tabs>
    <Modal v-model:open="overviewOpen" title="Hồ sơ học viên 360°" width="900px" :footer="null">
      <Spin :spinning="loading"><EcDataView :data="overview" /></Spin>
    </Modal>
    <Modal v-model:open="linkOpen" title="Liên kết phụ huynh — con" :ok-text="t('save')" :cancel-text="t('cancel')" @ok="link">
      <Form layout="vertical">
        <FormItem label="ID phụ huynh"><Input v-model:value="parentId" /></FormItem>
        <FormItem label="Quan hệ"><Input v-model:value="relation" placeholder="Mother / Father / Guardian" /></FormItem>
      </Form>
    </Modal>
  </Card>
</template>
