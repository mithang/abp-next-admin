<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { reactive, ref } from 'vue';
import { Button, Card, Form, FormItem, Input, InputNumber, Modal, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import EcResourcePage from '../EcResourcePage.vue';
import { col } from './shared';
const { t } = useEcI18n(); const api = useEnglishCenterApi();
const open = ref(false);
const form = reactive({ teacherId: '', month: new Date().getMonth() + 1, year: new Date().getFullYear(), branchId: '' });
async function calculate(reload?: () => void) {
  try {
    await api.calculatePayroll({ ...form, teacherId: form.teacherId || undefined, branchId: form.branchId || undefined });
    message.success('Đã tính lương giáo viên'); open.value = false; reload?.();
  } catch (e) { message.error(ecErrorMessage(e)); }
}
</script>
<template>
  <Card :title="t('payroll')" :bordered="false">
    <EcResourcePage resource="payroll" title="Lương giáo viên" readonly
      :columns="[col('teacherName','Giáo viên','Teacher'), col('month','Tháng','Month'), col('year','Năm','Year'), col('sessions','Số buổi dạy','Sessions'), col('hours','Số giờ','Hours'), col('totalAmount','Tổng lương','Total',{money:true}), col('amount','Số tiền','Amount',{money:true}), col('status','Trạng thái','Status',{tag:true})]">
      <template #toolbar="{ reload }">
        <Button type="primary" v-access:code="['EnglishCenter.Payroll.Create']"
          @click="open = true; (calculate as any).reload = reload">Tính lương kỳ</Button>
      </template>
    </EcResourcePage>
    <Modal v-model:open="open" title="Tính lương giáo viên" :ok-text="t('save')" :cancel-text="t('cancel')"
      @ok="calculate((calculate as any).reload)">
      <Form layout="vertical">
        <FormItem label="ID giáo viên (để trống = tất cả)"><Input v-model:value="form.teacherId" /></FormItem>
        <FormItem label="ID cơ sở (tùy chọn)"><Input v-model:value="form.branchId" /></FormItem>
        <FormItem label="Tháng"><InputNumber v-model:value="form.month" :min="1" :max="12" style="width:100%" /></FormItem>
        <FormItem label="Năm"><InputNumber v-model:value="form.year" style="width:100%" /></FormItem>
      </Form>
    </Modal>
  </Card>
</template>
