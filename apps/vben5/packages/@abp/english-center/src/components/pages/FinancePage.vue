<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { reactive, ref } from 'vue';
import { Alert, Button, Card, Form, FormItem, Input, InputNumber, Modal, Select, Spin, TabPane, Tabs, message } from 'ant-design-vue';
import { displayValue, ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type { EcReceiptDocument, EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import { col, fld, opts } from './shared';

const { t, isEn } = useEcI18n(); const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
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
/* ---- Biên lai in / Lưu PDF (B4) ---- */
const receiptOpen = ref(false);
const receiptLoading = ref(false);
const receiptError = ref('');
const receipt = ref<EcReceiptDocument | null>(null);
const methodLabel = (m?: string) => ({
  Cash: tx('Tiền mặt', 'Cash'), BankTransfer: tx('Chuyển khoản', 'Bank transfer'),
  VietQR: 'VietQR', VNPay: 'VNPay', MoMo: 'MoMo', ZaloPay: 'ZaloPay',
} as Record<string, string>)[m ?? ''] ?? m ?? '—';
const receiptDate = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'long', timeStyle: 'short' });
};
async function openReceipt(record: EcRecord) {
  receiptOpen.value = true; receiptLoading.value = true;
  receiptError.value = ''; receipt.value = null;
  try { receipt.value = await api.receiptDocument(record.id!); }
  catch (e) { receiptError.value = ecErrorMessage(e, tx('Không tải được biên lai', 'Failed to load receipt')); }
  finally { receiptLoading.value = false; }
}
function printReceipt() { window.print(); }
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
          :columns="[col('code','Mã phiếu','Code'), col('amount','Số tiền','Amount',{money:true}), col('issuedAt','Ngày thu','Issued',{date:true}), col('note','Ghi chú','Note')]">
          <template #row-actions="{ record }">
            <Button size="small" type="primary" @click="openReceipt(record)">
              {{ tx('In biên lai', 'Print receipt') }}
            </Button>
          </template>
        </EcResourcePage>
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
    <Modal v-model:open="receiptOpen" width="720px"
      :title="tx('Biên lai thu học phí', 'Tuition receipt')">
      <Spin :spinning="receiptLoading">
        <Alert v-if="receiptError" type="error" show-icon :message="receiptError">
          <template #action>
            <Button size="small" @click="receiptOpen = false">{{ tx('Đóng', 'Close') }}</Button>
          </template>
        </Alert>
        <div v-else-if="receipt" id="ec-receipt-print" class="ec-receipt">
          <div class="ec-receipt-head">
            <div class="ec-receipt-center">{{ receipt.centerName || tx('Trung tâm Anh ngữ', 'English Center') }}</div>
            <div v-if="receipt.branchName" class="ec-receipt-branch">{{ receipt.branchName }}</div>
            <h2>{{ tx('BIÊN LAI THU HỌC PHÍ', 'TUITION RECEIPT') }}</h2>
            <div class="ec-receipt-meta">
              <span>{{ tx('Số biên lai', 'Receipt no.') }}: <strong>{{ receipt.receiptCode || '—' }}</strong></span>
              <span>{{ tx('Ngày thu', 'Issued') }}: {{ receiptDate(receipt.issuedAt) }}</span>
            </div>
          </div>
          <table class="ec-receipt-table">
            <tbody>
              <tr><td>{{ tx('Học viên', 'Student') }}</td><td><strong>{{ receipt.studentName || '—' }}</strong></td></tr>
              <tr v-if="receipt.parentName"><td>{{ tx('Phụ huynh', 'Parent') }}</td><td>{{ receipt.parentName }}</td></tr>
              <tr><td>{{ tx('Hóa đơn', 'Invoice') }}</td><td>{{ receipt.invoiceCode || '—' }}</td></tr>
              <tr v-if="receipt.paymentCode"><td>{{ tx('Mã thanh toán', 'Payment code') }}</td><td>{{ receipt.paymentCode }}</td></tr>
              <tr><td>{{ tx('Phương thức', 'Method') }}</td><td>{{ methodLabel(receipt.method) }}</td></tr>
              <tr v-if="receipt.transactionRef"><td>{{ tx('Mã giao dịch', 'Transaction ref') }}</td><td>{{ receipt.transactionRef }}</td></tr>
              <tr v-if="receipt.note"><td>{{ tx('Ghi chú', 'Note') }}</td><td>{{ receipt.note }}</td></tr>
            </tbody>
          </table>
          <div class="ec-receipt-amount">
            <div>{{ tx('Số tiền đã thu', 'Amount received') }}: <strong>{{ formatMoney(receipt.amount) }}</strong></div>
            <div v-if="receipt.amountInWords" class="ec-receipt-words">
              ({{ tx('Bằng chữ', 'In words') }}: {{ receipt.amountInWords }})
            </div>
          </div>
          <div class="ec-receipt-sign">
            <div>
              <div><strong>{{ tx('Người thu', 'Received by') }}</strong></div>
              <div class="ec-receipt-sign-note">{{ tx('(Ký, ghi rõ họ tên)', '(Sign and print name)') }}</div>
            </div>
            <div>
              <div><strong>{{ tx('Phụ huynh / Học viên', 'Parent / Student') }}</strong></div>
              <div class="ec-receipt-sign-note">{{ tx('(Ký, ghi rõ họ tên)', '(Sign and print name)') }}</div>
            </div>
          </div>
        </div>
      </Spin>
      <template #footer>
        <Button @click="receiptOpen = false">{{ tx('Đóng', 'Close') }}</Button>
        <Button type="primary" :disabled="!receipt" @click="printReceipt">
          {{ tx('In / Lưu PDF', 'Print / Save PDF') }}
        </Button>
      </template>
    </Modal>
  </Card>
</template>

<style>
.ec-receipt { color: #111; background: #fff; padding: 8px 4px; font-size: 14px; }
.ec-receipt-head { text-align: center; border-bottom: 2px solid #111; padding-bottom: 12px; }
.ec-receipt-center { font-size: 20px; font-weight: 700; text-transform: uppercase; }
.ec-receipt-branch { color: #444; margin-top: 2px; }
.ec-receipt-head h2 { margin: 14px 0 8px; font-size: 22px; letter-spacing: 1px; }
.ec-receipt-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.ec-receipt-table { width: 100%; border-collapse: collapse; margin: 16px 0; }
.ec-receipt-table td { padding: 7px 8px; border-bottom: 1px dotted #bbb; vertical-align: top; }
.ec-receipt-table td:first-child { width: 200px; color: #444; }
.ec-receipt-amount { border: 1px solid #111; padding: 12px; font-size: 16px; }
.ec-receipt-words { font-style: italic; margin-top: 4px; }
.ec-receipt-sign { display: flex; justify-content: space-between; gap: 24px; margin-top: 28px; text-align: center; }
.ec-receipt-sign > div { flex: 1; min-height: 110px; }
.ec-receipt-sign-note { color: #666; font-size: 12px; margin-top: 2px; }
@media print {
  body * { visibility: hidden !important; }
  #ec-receipt-print, #ec-receipt-print * { visibility: visible !important; }
  #ec-receipt-print {
    position: absolute; inset: 0 auto auto 0; width: 100%;
    padding: 24px; box-sizing: border-box;
  }
}
</style>
