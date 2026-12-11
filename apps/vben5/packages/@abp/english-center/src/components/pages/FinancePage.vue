<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { reactive, ref } from 'vue';
import { Button, Card, Form, FormItem, Input, InputNumber, Modal, Select, TabPane, Tabs, message } from 'ant-design-vue';
import { displayValue, ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';

const { t } = useEcI18n(); const api = useEnglishCenterApi();
const payOpen = ref(false); const payRow = ref<EcRecord | null>(null);
const pay = reactive({ amount: undefined as number | undefined, method: 'VietQR', note: '' });
const qrOpen = ref(false); const qrData = ref<any>(null);
async function doPay(reload?: () => void) {
  try {
    await api.payInvoice(payRow.value!.id!, { ...pay, paymentMethod: pay.method });
    message.success('Đã ghi nhận thanh toán'); payOpen.value = false; reload?.();
  } catch (e) { message.error(ecErrorMessage(e)); }
}
async function vietQr(row: EcRecord) {
  try {
    qrData.value = await api.createVietQr({
      invoiceId: row.id, amount: row.remainingAmount ?? row.amount ?? row.totalAmount,
      studentId: row.studentId,
    });
    qrOpen.value = true;
  } catch (e) { message.error(ecErrorMessage(e)); }
}
async function confirm(record: EcRecord, reload: () => void) {
  try { await api.confirmPayment(record.id!); message.success('Đã đối soát / Confirmed'); reload(); }
  catch (e) { message.error(ecErrorMessage(e)); }
}
const invoiceCols = [col('code', 'Mã hóa đơn', 'Invoice code'), col('studentName', 'Học viên', 'Student'),
  col('totalAmount', 'Tổng tiền', 'Total', { money: true }), col('amount', 'Số tiền', 'Amount', { money: true }),
  col('paidAmount', 'Đã đóng', 'Paid', { money: true }), col('remainingAmount', 'Còn nợ', 'Remaining', { money: true }),
  col('dueDate', 'Hạn đóng', 'Due date', { date: true }), col('status', 'Trạng thái', 'Status', { tag: true })];
</script>
<template>
  <Card :title="t('finance')" :bordered="false">
    <Tabs>
      <TabPane key="packages" tab="Gói học phí">
        <EcResourcePage resource="tuition-packages" title="Gói học phí" permission-feature="TuitionPackages"
          :columns="[col('name','Tên gói','Package'), col('courseName','Khóa học','Course'), col('type','Loại gói','Type',{tag:true}), col('sessions','Số buổi','Sessions'), col('price','Giá','Price',{money:true}), col('isActive','Hoạt động','Active')]"
          :fields="[fld('name','Tên gói','Package name',{required:true}), fld('courseId','ID khóa học','Course ID'), fld('type','Loại (khóa/tháng/buổi)','Type',{type:'select',options:opts(['Course','Monthly','SessionPack'])}), fld('sessions','Số buổi','Sessions',{type:'number'}), fld('durationMonths','Số tháng','Months',{type:'number'}), fld('price','Giá','Price',{type:'money'}), fld('isActive','Hoạt động','Active',{type:'switch'})]" />
      </TabPane>
      <TabPane key="invoices" tab="Hóa đơn / Thu phí">
        <EcResourcePage resource="invoices" title="Hóa đơn" permission-feature="Invoices" :columns="invoiceCols"
          :fields="[fld('studentId','ID học viên','Student ID'), fld('tuitionPackageId','ID gói học phí','Package ID'), fld('totalAmount','Tổng tiền','Total',{type:'money'}), fld('discountAmount','Giảm giá','Discount',{type:'money'}), fld('dueDate','Hạn đóng','Due date',{type:'date'}), fld('installmentCount','Số kỳ trả góp','Installments',{type:'number'}), fld('note','Ghi chú','Note',{type:'textarea'})]">
          <template #row-actions="{ record, reload }">
            <Button size="small" type="primary" v-access:code="['EnglishCenter.Payments.Create']"
              @click="payRow = record; pay.amount = record.remainingAmount ?? record.totalAmount ?? record.amount; payOpen = true; (doPay as any).reload = reload">
              Thu tiền
            </Button>
            <Button size="small" @click="vietQr(record)">VietQR</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <TabPane key="payments" tab="Thanh toán / Đối soát">
        <EcResourcePage resource="payments" title="Thanh toán" permission-feature="Payments"
          :columns="[col('code','Mã giao dịch','Code'), col('studentName','Học viên','Student'), col('amount','Số tiền','Amount',{money:true}), col('method','Phương thức','Method',{tag:true}), col('paymentMethod','Kênh','Channel',{tag:true}), col('status','Trạng thái','Status',{tag:true}), col('paidAt','Thời gian','Paid at',{date:true})]"
          :fields="[fld('invoiceId','ID hóa đơn','Invoice ID'), fld('studentId','ID học viên','Student ID'), fld('amount','Số tiền','Amount',{type:'money'}), fld('method','Phương thức','Method',{type:'select',options:opts(['Cash','BankTransfer','VietQR','VNPay','MoMo','ZaloPay'])}), fld('note','Ghi chú','Note')]">
          <template #row-actions="{ record, reload }">
            <Button size="small" v-access:code="['EnglishCenter.Payments.Edit']" @click="confirm(record, reload)">Đối soát</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <TabPane key="debts" tab="Công nợ">
        <EcResourcePage resource="debts" title="Công nợ" readonly
          :columns="[col('studentName','Học viên','Student'), col('totalDebt','Tổng nợ','Total debt',{money:true}), col('amount','Số nợ','Amount',{money:true}), col('overdueDays','Ngày quá hạn','Overdue days'), col('dueDate','Hạn đóng','Due date',{date:true}), col('status','Trạng thái','Status',{tag:true})]" />
      </TabPane>
      <TabPane key="receipts" tab="Phiếu thu">
        <EcResourcePage resource="receipts" title="Phiếu thu" readonly
          :columns="[col('code','Mã phiếu','Code'), col('studentName','Học viên','Student'), col('amount','Số tiền','Amount',{money:true}), col('method','Phương thức','Method',{tag:true}), col('createdAt','Ngày thu','Date',{date:true})]" />
      </TabPane>
      <TabPane key="cashbook" tab="Sổ quỹ">
        <EcResourcePage resource="cashbook" title="Sổ quỹ" readonly
          :columns="[col('date','Ngày','Date',{date:true}), col('type','Thu/Chi','Type',{tag:true}), col('amount','Số tiền','Amount',{money:true}), col('balance','Số dư','Balance',{money:true}), col('description','Diễn giải','Description')]" />
      </TabPane>
    </Tabs>
    <Modal v-model:open="payOpen" title="Thu học phí" :ok-text="t('save')" :cancel-text="t('cancel')"
      @ok="doPay((doPay as any).reload)">
      <Form layout="vertical">
        <FormItem label="Số tiền"><InputNumber v-model:value="pay.amount" style="width:100%" /></FormItem>
        <FormItem label="Phương thức">
          <Select v-model:value="pay.method" :options="opts(['Cash','BankTransfer','VietQR','VNPay','MoMo','ZaloPay'])" />
        </FormItem>
        <FormItem label="Ghi chú"><Input v-model:value="pay.note" /></FormItem>
      </Form>
    </Modal>
    <Modal v-model:open="qrOpen" title="VietQR thanh toán" width="640px" :footer="null">
      <EcDataView :data="qrData" />
      <p v-if="qrData?.qrPayload" style="word-break:break-all"><strong>QR payload:</strong> {{ qrData.qrPayload }}</p>
      <p v-if="qrData">{{ displayValue(qrData.bankName ?? qrData.bankCode) }} — {{ displayValue(qrData.accountNumber) }} — {{ displayValue(qrData.accountName) }}</p>
    </Modal>
  </Card>
</template>
