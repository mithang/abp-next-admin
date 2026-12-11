<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { reactive, ref } from 'vue';
import { Button, Card, Form, FormItem, Input, Modal, Select, TabPane, Tabs, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcRecord } from '../../types';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';
const { t } = useEcI18n(); const api = useEnglishCenterApi();
const open = ref(false); const row = ref<EcRecord | null>(null);
const form = reactive({ studentId: '', method: 'VietQR' });
async function purchase(reload?: () => void) {
  try {
    await api.purchaseMembership(row.value!.id!, { ...form, paymentMethod: form.method });
    message.success('Đã mua hội viên / Membership purchased'); open.value = false; reload?.();
  } catch (e) { message.error(ecErrorMessage(e)); }
}
</script>
<template>
  <Card :title="t('memberships')" :bordered="false">
    <Tabs><TabPane key="memberships" tab="Gói hội viên">
    <EcResourcePage resource="memberships" title="Hội viên" permission-feature="Memberships"
      :columns="[col('name','Tên gói hội viên','Membership'), col('type','Loại','Type',{tag:true}), col('price','Giá','Price',{money:true}), col('durationMonths','Số tháng','Months'), col('studentName','Học viên','Student'), col('status','Trạng thái','Status',{tag:true}), col('expiresAt','Hết hạn','Expires',{date:true})]"
      :fields="[fld('name','Tên gói','Name',{required:true}), fld('type','Loại (cá nhân/gia đình)','Type',{type:'select',options:opts(['Individual','Family'])}), fld('price','Giá','Price',{type:'money'}), fld('durationMonths','Số tháng','Months',{type:'number'}), fld('maxMembers','Số thành viên tối đa','Max members',{type:'number'}), fld('description','Mô tả','Description',{type:'textarea'}), fld('isActive','Đang bán','Active',{type:'switch'})]">
      <template #row-actions="{ record, reload }">
        <Button size="small" type="primary" v-access:code="['EnglishCenter.Memberships.Create']"
          @click="row = record; open = true; (purchase as any).reload = reload">Mua gói</Button>
      </template>
    </EcResourcePage>
    </TabPane><TabPane key="orders" tab="Đơn hàng">
      <EcResourcePage resource="orders" title="Đơn hàng" readonly
        :columns="[col('code','Mã đơn','Order code'), col('studentName','Học viên','Student'), col('totalAmount','Tổng tiền','Total',{money:true}), col('status','Trạng thái','Status',{tag:true}), col('createdAt','Ngày đặt','Created',{date:true})]" />
    </TabPane></Tabs>
    <Modal v-model:open="open" title="Mua gói hội viên (qua thanh toán)" :ok-text="t('save')"
      :cancel-text="t('cancel')" @ok="purchase((purchase as any).reload)">
      <Form layout="vertical">
        <FormItem label="ID học viên"><Input v-model:value="form.studentId" /></FormItem>
        <FormItem label="Phương thức thanh toán">
          <Select v-model:value="form.method" :options="opts(['VietQR','VNPay','MoMo','ZaloPay','Cash'])" />
        </FormItem>
      </Form>
    </Modal>
  </Card>
</template>
