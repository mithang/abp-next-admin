<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { onMounted, ref } from 'vue';
import { Alert, Button, Card, Empty, Select, Space, Spin, TabPane, Tabs, Table, message } from 'ant-design-vue';
import { displayValue, ecErrorMessage, formatDate, normalizePaged, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import { ATTENDANCE_STATUSES, type EcRecord } from '../../types';
import EcResourcePage from '../EcResourcePage.vue';
import LeaveMakeupTab from './LeaveMakeupTab.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const sessions = ref<EcRecord[]>([]); const sessionId = ref<string>();
const roster = ref<EcRecord[]>([]); const loading = ref(false); const saving = ref(false); const error = ref('');
const statusLabel: Record<string, string> = { Present: 'Có mặt', Absent: 'Vắng', Late: 'Đi muộn', Excused: 'Vắng có phép' };
async function loadSessions() {
  try { sessions.value = (await api.list('sessions', { maxResultCount: 100 })).items; }
  catch (e) { error.value = ecErrorMessage(e, t('error')); }
}
async function loadRoster() {
  if (!sessionId.value) return;
  loading.value = true; error.value = '';
  try {
    const res = normalizePaged(await api.attendanceOfSession(sessionId.value));
    roster.value = res.items.map((r) => ({ ...r, status: r.status ?? r.attendanceStatus ?? 'Present' }));
    if (!roster.value.length) {
      const students = (await api.list('students', { maxResultCount: 100 })).items;
      roster.value = students.map((s) => ({ studentId: s.id, studentName: s.fullName ?? s.name, status: 'Present' }));
    }
  } catch (e) { error.value = ecErrorMessage(e, t('error')); }
  finally { loading.value = false; }
}
async function save() {
  if (!sessionId.value) return;
  saving.value = true;
  try {
    await api.markAttendance(sessionId.value, roster.value.map((r) => ({
      studentId: r.studentId ?? r.id, status: r.status, note: r.note,
    })));
    message.success('Đã lưu điểm danh / Attendance saved');
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { saving.value = false; }
}
onMounted(loadSessions);
</script>
<template>
  <Card :title="t('attendance')" :bordered="false">
    <Tabs>
      <TabPane key="mark" tab="Điểm danh theo buổi">
        <Space wrap style="margin-bottom: 12px">
          <Select v-model:value="sessionId" placeholder="Chọn buổi học / Select session" style="width: 420px"
            :options="sessions.map((s) => ({ value: s.id, label: `${displayValue(s.className ?? s.name)} — ${formatDate(s.startTime)}` }))"
            @change="loadRoster" />
          <Button @click="loadSessions">{{ t('refresh') }}</Button>
          <Button type="primary" :loading="saving" :disabled="!roster.length"
            v-access:code="['EnglishCenter.Attendance.Create']" @click="save">Lưu điểm danh</Button>
        </Space>
        <Alert v-if="error" type="error" show-icon :message="error" style="margin-bottom: 12px" />
        <Spin :spinning="loading">
          <Empty v-if="!roster.length" :description="sessionId ? t('empty') : 'Chọn buổi học để điểm danh'" />
          <Table v-else :data-source="roster" :pagination="false" row-key="studentId" size="middle">
            <Table.Column title="Học viên">
              <template #default="{ record }">{{ displayValue(record.studentName ?? record.fullName ?? record.name) }}</template>
            </Table.Column>
            <Table.Column title="Trạng thái" :width="420">
              <template #default="{ record }">
                <Space wrap>
                  <Button v-for="s in ATTENDANCE_STATUSES" :key="s" size="small"
                    :type="record.status === s ? 'primary' : 'default'" @click="record.status = s">
                    {{ statusLabel[s] }}
                  </Button>
                </Space>
              </template>
            </Table.Column>
          </Table>
        </Spin>
      </TabPane>
      <TabPane key="leave-makeup" tab="Xin nghỉ & học bù">
        <LeaveMakeupTab />
      </TabPane>
      <TabPane key="makeup" tab="Ví buổi học bù">
        <EcResourcePage resource="makeup-credits" title="Buổi học bù" permission-feature="Attendance"
          :columns="[col('studentName','Học viên','Student'), col('credits','Số buổi còn','Credits'), col('remainingCredits','Buổi còn lại','Remaining'), col('expiresAt','Hết hạn','Expires',{date:true}), col('reason','Lý do','Reason')]"
          :fields="[fld('studentId','ID học viên','Student ID'), fld('credits','Số buổi','Credits',{type:'number'}), fld('expiresAt','Hết hạn','Expires',{type:'date'}), fld('reason','Lý do','Reason')]" />
      </TabPane>
      <TabPane key="history" tab="Lịch sử điểm danh">
        <EcResourcePage resource="attendance" title="Điểm danh" readonly
          :columns="[col('studentName','Học viên','Student'), col('className','Lớp','Class'), col('sessionDate','Ngày học','Date',{date:true}), col('status','Trạng thái','Status',{tag:true}), col('note','Ghi chú','Note')]" />
      </TabPane>
    </Tabs>
    <span style="display:none">{{ opts([]).length }}</span>
  </Card>
</template>
