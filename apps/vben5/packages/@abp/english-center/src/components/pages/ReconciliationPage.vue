<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Input, Modal, Radio,
  RadioGroup, Row, Space, Spin, Statistic, Table, Tag, Textarea, Upload,
  message,
} from 'ant-design-vue';
import { ecErrorMessage, formatMoney, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type {
  EcBankTransaction, EcOpenInvoice, EcReconciliationImportResult,
  EcReconciliationImportRow, EcReconciliationStatus, EcReconciliationSummary,
} from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
const PERM = ['EnglishCenter.Reconciliation', 'EnglishCenter.Reconciliation.Create'];
const PERM_EDIT = ['EnglishCenter.Reconciliation', 'EnglishCenter.Reconciliation.Edit'];

const loading = ref(false);
const error = ref('');
const items = ref<EcBankTransaction[]>([]);
const summary = ref<EcReconciliationSummary>({});
const filters = reactive({ status: '' as '' | EcReconciliationStatus, keyword: '' });

const statusMeta: Record<EcReconciliationStatus, { color: string; vi: string; en: string }> = {
  unmatched: { color: 'red', vi: 'Chưa khớp', en: 'Unmatched' },
  partial: { color: 'orange', vi: 'Khớp một phần', en: 'Partially matched' },
  matched: { color: 'green', vi: 'Đã khớp', en: 'Matched' },
  ignored: { color: 'default', vi: 'Đã bỏ qua', en: 'Ignored' },
};
const statusOf = (r: EcBankTransaction): EcReconciliationStatus =>
  statusMeta[r.status] ? r.status : 'unmatched';
const shortDate = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' });
};
const shortDay = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(isEn.value ? 'en-GB' : 'vi-VN');
};

const cards = computed(() => {
  const s = summary.value;
  const fromItems = (st: EcReconciliationStatus) => items.value.filter((i) => statusOf(i) === st);
  const sum = (rows: EcBankTransaction[]) => rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  return [
    {
      key: 'unmatched', color: '#cf1322',
      title: tx('Chưa khớp — cần xử lý', 'Unmatched — needs action'),
      value: s.unmatchedCount ?? fromItems('unmatched').length,
      sub: formatMoney(s.unmatchedAmount ?? sum(fromItems('unmatched'))),
      hint: tx('tổng tiền chưa đối soát', 'total unreconciled amount'),
    },
    {
      key: 'partial', color: '#d48806',
      title: tx('Khớp một phần', 'Partially matched'),
      value: s.partialCount ?? fromItems('partial').length,
      sub: tx('giao dịch', 'transactions'), hint: tx('đã ghi nhận một phần hoá đơn', 'partly applied to an invoice'),
    },
    {
      key: 'matched', color: '#389e0d',
      title: tx('Đã khớp', 'Matched'),
      value: s.matchedCount ?? fromItems('matched').length,
      sub: formatMoney(s.matchedAmount ?? sum(fromItems('matched'))),
      hint: tx('tổng tiền đã đối soát', 'total reconciled amount'),
    },
    {
      key: 'ignored', color: undefined,
      title: tx('Đã bỏ qua', 'Ignored'),
      value: s.ignoredCount ?? fromItems('ignored').length,
      sub: tx('giao dịch', 'transactions'), hint: tx('không thuộc học phí', 'not tuition-related'),
    },
  ];
});

async function load() {
  loading.value = true; error.value = '';
  try {
    const res = await api.reconciliationTransactions({
      status: filters.status || undefined,
      keyword: filters.keyword.trim() || undefined,
    });
    items.value = res.items ?? [];
    if (res.summary) summary.value = res.summary;
  } catch (e) {
    items.value = [];
    error.value = ecErrorMessage(e, t('error'));
  } finally { loading.value = false; }
}
onMounted(load);

/* ================= Import sao kê CSV ================= */
const SAMPLE_CSV = [
  'ma_giao_dich,so_tien,noi_dung,ngay,nguoi_gui',
  'FT24060112345,1500000,"EC HD2026-0001 hoc phi thang 6",01/06/2026 08:30,NGUYEN VAN A',
  'FT24060112346,2.500.000,"EC HD2026-0002 hoc phi khoa Starter",01/06/2026,TRAN THI B',
].join('\n');

interface ParsedRow { line: number; row?: EcReconciliationImportRow; error?: string }
const importText = ref('');
const sourceName = ref('');
const importResult = ref<EcReconciliationImportResult | null>(null);
const importing = ref(false);

const HEADER_ALIASES: Record<string, string[]> = {
  transactionRef: ['transactionref', 'magiaodich', 'magd', 'transactionid', 'ref', 'sochungtu', 'machungtu', 'idgiaodich', 'sogiaodich'],
  amount: ['amount', 'sotien', 'giatri', 'sotienvao', 'ghico', 'phatsinhco', 'tienvao', 'credit'],
  transferContent: ['transfercontent', 'noidung', 'noidungchuyenkhoan', 'noidungck', 'description', 'content', 'diengiai', 'mota'],
  transactionDate: ['transactiondate', 'ngay', 'ngaygiaodich', 'ngaychuyenkhoan', 'ngayhachtoan', 'date', 'thoigian'],
  senderName: ['sendername', 'nguoigui', 'nguoichuyen', 'tennguoigui', 'tennguoichuyen', 'sender', 'nguoichuyenkhoan'],
  senderAccount: ['senderaccount', 'sotaikhoan', 'sotaikhoangui', 'taikhoangui', 'stk', 'account'],
};
const normHeader = (h: string) => h.toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');

/** Tách CSV tôn trọng dấu ngoặc kép; tự nhận dấu phân cách , ; hoặc tab. */
function splitCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const counts = [',', ';', '\t'].map((d) => [d, firstLine.split(d).length - 1] as const);
  const delim = counts.sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
  const rows: string[][] = [];
  let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

/** 1.500.000 / 1,500,000 / 1500000,50 / 1.500.000,50 → số. */
function parseAmount(raw: string): number {
  let s = String(raw ?? '').replace(/[₫\s]/g, '').replace(/vnd$/i, '');
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-');
  s = s.replace(/[()+-]/g, '');
  const hasDot = s.includes('.'); const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const thou = dec === '.' ? ',' : '.';
    s = s.split(thou).join('').replace(dec, '.');
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ',';
    const parts = s.split(sep);
    const isThousand = parts.length > 2 || (parts[1]?.length === 3 && (parts[0]?.length ?? 99) <= 3);
    s = isThousand ? parts.join('') : parts.join('.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : NaN;
}

/** dd/MM/yyyy [HH:mm[:ss]], dd-MM-yyyy, yyyy-MM-dd, ISO → ISO string. */
function parseDate(raw: string): string | undefined {
  const s = String(raw ?? '').trim();
  if (!s) return undefined;
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]),
      Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0));
    const valid = d.getFullYear() === Number(m[3]) && d.getMonth() === Number(m[2]) - 1
      && d.getDate() === Number(m[1]);
    return valid ? d.toISOString() : '';
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

const parsed = computed<ParsedRow[]>(() => {
  const text = importText.value.trim();
  if (!text) return [];
  const grid = splitCsv(text);
  if (!grid.length) return [];
  const headerMap = new Map<number, string>();
  (grid[0] ?? []).forEach((h, idx) => {
    const n = normHeader(h);
    for (const [field, aliases] of Object.entries(HEADER_ALIASES))
      if (aliases.includes(n)) headerMap.set(idx, field);
  });
  const hasHeader = headerMap.size >= 2;
  if (!hasHeader) {
    ['transactionRef', 'amount', 'transferContent', 'transactionDate', 'senderName']
      .forEach((f, i) => headerMap.set(i, f));
  }
  const seen = new Set<string>();
  const out: ParsedRow[] = [];
  grid.slice(hasHeader ? 1 : 0).forEach((cells, i) => {
    const line = i + (hasHeader ? 2 : 1);
    const get = (field: string) => {
      for (const [idx, f] of headerMap) if (f === field) return (cells[idx] ?? '').trim();
      return '';
    };
    const transactionRef = get('transactionRef');
    const amount = parseAmount(get('amount'));
    const transferContent = get('transferContent');
    const dateRaw = get('transactionDate');
    const transactionDate = parseDate(dateRaw);
    const fail = (vi: string, en: string) => out.push({ line, error: tx(vi, en) });
    if (!transactionRef) return fail('Thiếu mã giao dịch', 'Missing transaction reference');
    if (!Number.isFinite(amount) || amount <= 0)
      return fail(`Số tiền không hợp lệ: "${get('amount')}"`, `Invalid amount: "${get('amount')}"`);
    if (!transferContent) return fail('Thiếu nội dung chuyển khoản', 'Missing transfer content');
    if (dateRaw && !transactionDate)
      return fail(`Ngày không hợp lệ: "${dateRaw}"`, `Invalid date: "${dateRaw}"`);
    if (seen.has(transactionRef))
      return fail(`Mã giao dịch trùng trong file: ${transactionRef}`, `Duplicate reference in file: ${transactionRef}`);
    seen.add(transactionRef);
    out.push({
      line,
      row: {
        transactionRef, amount, transferContent,
        transactionDate: transactionDate || undefined,
        senderName: get('senderName') || undefined,
        senderAccount: get('senderAccount') || undefined,
      },
    });
  });
  return out;
});
const validRows = computed(() => parsed.value.filter((p) => p.row).map((p) => p.row!));
const errorRows = computed(() => parsed.value.filter((p) => p.error));

function onFile(file: File) {
  sourceName.value = file.name;
  file.text().then((text) => { importText.value = text; importResult.value = null; })
    .catch(() => message.error(tx('Không đọc được file CSV', 'Could not read the CSV file')));
  return false; // chặn upload tự động của antd — parse ngay tại client
}
function downloadSample() {
  const url = URL.createObjectURL(new Blob(['﻿' + SAMPLE_CSV], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'mau-sao-ke-vietqr.csv'; a.click();
  URL.revokeObjectURL(url);
}
async function copySample() {
  try {
    await navigator.clipboard.writeText(SAMPLE_CSV);
    message.success(tx('Đã sao chép mẫu CSV', 'Sample CSV copied'));
  } catch { message.warning(tx('Trình duyệt không cho sao chép — hãy tải mẫu CSV', 'Clipboard blocked — download the sample instead')); }
}
async function submitImport() {
  if (!validRows.value.length) return;
  importing.value = true; importResult.value = null;
  try {
    const res = await api.importReconciliation(
      sourceName.value.trim() || tx('Dán sao kê thủ công', 'Pasted statement'), validRows.value);
    importResult.value = res;
    message.success(tx(
      `Đã import ${res.imported ?? validRows.value.length} giao dịch: khớp ${res.matched ?? 0}, khớp một phần ${res.partial ?? 0}, chưa khớp ${res.unmatched ?? 0}.`,
      `Imported ${res.imported ?? validRows.value.length} transactions: ${res.matched ?? 0} matched, ${res.partial ?? 0} partial, ${res.unmatched ?? 0} unmatched.`));
    importText.value = ''; sourceName.value = '';
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { importing.value = false; }
}

/* ================= Khớp thủ công ================= */
const matchOpen = ref(false);
const matchRow = ref<EcBankTransaction | null>(null);
const matchSaving = ref(false);
const invoiceKeyword = ref('');
const invoiceLoading = ref(false);
const invoiceError = ref('');
const openInvoices = ref<EcOpenInvoice[]>([]);
const selectedInvoiceId = ref<string>('');
const selectedInvoice = computed(() => openInvoices.value.find((i) => i.id === selectedInvoiceId.value));
const remainingOf = (inv: EcOpenInvoice) =>
  inv.remaining ?? Math.max(0, (Number(inv.amount) || 0) - (Number(inv.paidAmount) || 0));
const matchHint = computed(() => {
  const inv = selectedInvoice.value; const row = matchRow.value;
  if (!inv || !row) return null;
  const diff = Number(row.amount) - remainingOf(inv);
  if (diff === 0) return { type: 'success' as const, text: tx('Số tiền khớp đúng số còn nợ — hoá đơn sẽ được thanh toán đủ.', 'Amount equals the remaining balance — the invoice will be fully paid.') };
  if (diff < 0) return { type: 'warning' as const, text: tx(`Giao dịch ít hơn số còn nợ ${formatMoney(-diff)} — hoá đơn sẽ ở trạng thái khớp một phần.`, `Transaction is ${formatMoney(-diff)} below the balance — the invoice will be partially paid.`) };
  return { type: 'warning' as const, text: tx(`Giao dịch nhiều hơn số còn nợ ${formatMoney(diff)} — kiểm tra lại trước khi khớp, phần thừa cần xử lý riêng.`, `Transaction exceeds the balance by ${formatMoney(diff)} — double-check before matching; the excess needs separate handling.`) };
});

async function searchInvoices() {
  invoiceLoading.value = true; invoiceError.value = '';
  try { openInvoices.value = await api.reconciliationOpenInvoices(invoiceKeyword.value.trim() || undefined); }
  catch (e) { openInvoices.value = []; invoiceError.value = ecErrorMessage(e, t('error')); }
  finally { invoiceLoading.value = false; }
}
function openMatch(row: EcBankTransaction) {
  if (statusOf(row) !== 'unmatched') return; // backend: partial/matched/ignored → AlreadyProcessed
  matchRow.value = row; selectedInvoiceId.value = '';
  invoiceKeyword.value = row.studentName ?? '';
  matchOpen.value = true;
  searchInvoices();
}
async function submitMatch() {
  const row = matchRow.value;
  if (!row || !selectedInvoiceId.value) return;
  matchSaving.value = true;
  try {
    await api.matchReconciliation(row.id, selectedInvoiceId.value);
    message.success(tx(
      `Đã khớp giao dịch ${row.transactionRef} với hoá đơn ${selectedInvoice.value?.code ?? ''}.`,
      `Transaction ${row.transactionRef} matched to invoice ${selectedInvoice.value?.code ?? ''}.`));
    matchOpen.value = false;
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { matchSaving.value = false; }
}

/* ================= Bỏ qua ================= */
const ignoreOpen = ref(false);
const ignoreRow = ref<EcBankTransaction | null>(null);
const ignoreReason = ref('');
const ignoreSaving = ref(false);
function openIgnore(row: EcBankTransaction) {
  if (statusOf(row) !== 'unmatched') return; // backend: partial/matched/ignored → AlreadyProcessed
  ignoreRow.value = row; ignoreReason.value = ''; ignoreOpen.value = true;
}
async function submitIgnore() {
  const row = ignoreRow.value; if (!row) return;
  if (!ignoreReason.value.trim()) {
    message.warning(tx('Vui lòng nhập lý do bỏ qua để lưu vết kiểm toán.', 'Please enter a reason for the audit trail.'));
    return;
  }
  ignoreSaving.value = true;
  try {
    await api.ignoreReconciliation(row.id, ignoreReason.value.trim());
    message.success(tx(`Đã bỏ qua giao dịch ${row.transactionRef}.`, `Transaction ${row.transactionRef} ignored.`));
    ignoreOpen.value = false;
    await load();
  } catch (e) { message.error(ecErrorMessage(e)); }
  finally { ignoreSaving.value = false; }
}

// Tổng width ~1100px: vừa vùng nội dung ở viewport 1440px (kể cả sidebar)
// nên không cần scroll ngang và không cột nào bị cột Thao tác fixed đè lên.
// Nội dung dài (CK/lý do/tên) wrap trong ô; mã dài ellipsis + title xem đầy đủ.
// Màn nhỏ hơn vẫn scroll ngang theo scroll.x ở Table bên dưới.
const columns = computed(() => [
  { title: tx('Mã giao dịch', 'Transaction ref'), key: 'transactionRef', width: 110 },
  { title: tx('Số tiền', 'Amount'), key: 'amount', width: 100, align: 'right' as const },
  { title: tx('Nội dung chuyển khoản', 'Transfer content'), key: 'transferContent', width: 160 },
  { title: tx('Người gửi', 'Sender'), key: 'senderName', width: 95 },
  { title: tx('Ngày giao dịch', 'Date'), key: 'transactionDate', width: 88 },
  { title: tx('Trạng thái', 'Status'), key: 'status', width: 92 },
  { title: tx('Lý do khớp / bỏ qua', 'Match / ignore reason'), key: 'matchReason', width: 145 },
  { title: tx('Hoá đơn', 'Invoice'), key: 'invoiceCode', width: 88 },
  { title: tx('Học viên', 'Student'), key: 'studentName', width: 98 },
  { title: t('actions'), key: 'actions', width: 124 },
]);
const invoiceColumns = computed(() => [
  { title: '', key: 'pick', width: 40 },
  { title: tx('Hoá đơn', 'Invoice'), key: 'code', width: 150 },
  { title: tx('Học viên', 'Student'), key: 'studentName' },
  { title: tx('Tổng', 'Total'), key: 'amount', width: 130, align: 'right' as const },
  { title: tx('Đã trả', 'Paid'), key: 'paidAmount', width: 130, align: 'right' as const },
  { title: tx('Còn nợ', 'Remaining'), key: 'remaining', width: 140, align: 'right' as const },
  { title: tx('Hạn nộp', 'Due date'), key: 'dueDate', width: 110 },
]);
const previewColumns = computed(() => [
  { title: tx('Dòng', 'Line'), dataIndex: 'line', key: 'line', width: 70 },
  { title: tx('Mã GD', 'Ref'), key: 'transactionRef', width: 170 },
  { title: tx('Số tiền', 'Amount'), key: 'amount', width: 140, align: 'right' as const },
  { title: tx('Nội dung', 'Content'), key: 'transferContent' },
  { title: tx('Người gửi', 'Sender'), key: 'senderName', width: 170 },
]);
</script>

<template>
  <Card :title="t('reconciliation')" :bordered="false">
    <template #extra><Button @click="load">{{ t('refresh') }}</Button></template>
    <p style="margin-top: 0; color: #666">
      {{ tx('Import sao kê ngân hàng, hệ thống tự khớp giao dịch VietQR với hoá đơn học phí theo nội dung chuyển khoản. Giao dịch chưa khớp được kế toán khớp thủ công hoặc bỏ qua kèm lý do.',
        'Import a bank statement and VietQR transfers are auto-matched to tuition invoices by transfer content. Accountants manually match or ignore the rest, with a reason.') }}
    </p>
    <Spin :spinning="loading">
      <Row :gutter="[12, 12]">
        <Col v-for="c in cards" :key="c.key" :xs="12" :lg="6">
          <Card size="small" hoverable @click="filters.status = c.key as EcReconciliationStatus; load()">
            <Statistic :title="c.title" :value="c.value"
              :value-style="c.color ? { color: c.color } : undefined" />
            <div style="margin-top: 4px"><strong>{{ c.sub }}</strong>
              <span style="color: #888"> · {{ c.hint }}</span></div>
          </Card>
        </Col>
      </Row>

      <Card size="small" style="margin-top: 16px"
        :title="tx('Import sao kê (CSV)', 'Import bank statement (CSV)')">
        <Space wrap style="margin-bottom: 12px">
          <Upload accept=".csv,text/csv" :show-upload-list="false" :before-upload="onFile">
            <Button v-access:code="PERM">{{ tx('Chọn file .csv', 'Choose .csv file') }}</Button>
          </Upload>
          <Button @click="downloadSample">{{ tx('Tải mẫu CSV', 'Download sample CSV') }}</Button>
          <Button @click="copySample">{{ tx('Sao chép mẫu CSV', 'Copy sample CSV') }}</Button>
          <Input v-model:value="sourceName" allow-clear style="width: 260px"
            :placeholder="tx('Tên nguồn sao kê (VD: Vietcombank 06/2026)', 'Statement source (e.g. Vietcombank 06/2026)')" />
        </Space>
        <Textarea v-model:value="importText" :rows="5" allow-clear
          :placeholder="tx('…hoặc dán nội dung CSV vào đây. Cột hỗ trợ: ma_giao_dich, so_tien, noi_dung, ngay, nguoi_gui (hoặc transactionRef, amount, transferContent, transactionDate, senderName). Số tiền chấp nhận 1.500.000 / 1,500,000.',
            '…or paste CSV here. Columns: transactionRef, amount, transferContent, transactionDate, senderName (Vietnamese headers also accepted). Amounts may use 1,500,000 or 1.500.000.')"
          @update:value="importResult = null" />
        <Alert v-if="importResult" type="success" show-icon style="margin-top: 12px"
          :message="tx(`Import xong: tổng ${importResult.total ?? '—'} dòng, đã nhập ${importResult.imported ?? '—'}, trùng ${importResult.duplicates ?? 0}, khớp ${importResult.matched ?? 0}, khớp một phần ${importResult.partial ?? 0}, chưa khớp ${importResult.unmatched ?? 0}.`,
            `Import done: ${importResult.total ?? '—'} rows, ${importResult.imported ?? '—'} imported, ${importResult.duplicates ?? 0} duplicates, ${importResult.matched ?? 0} matched, ${importResult.partial ?? 0} partial, ${importResult.unmatched ?? 0} unmatched.`)" />
        <template v-if="parsed.length">
          <Alert :type="errorRows.length ? 'warning' : 'info'" show-icon style="margin-top: 12px"
            :message="tx(`Xem trước: ${validRows.length} dòng hợp lệ, ${errorRows.length} dòng lỗi (sẽ bị bỏ qua khi import).`,
              `Preview: ${validRows.length} valid rows, ${errorRows.length} invalid rows (skipped on import).`)" />
          <ul v-if="errorRows.length" style="margin: 8px 0 0; color: #cf1322">
            <li v-for="e in errorRows.slice(0, 10)" :key="e.line">
              {{ tx('Dòng', 'Line') }} {{ e.line }}: {{ e.error }}
            </li>
            <li v-if="errorRows.length > 10">… {{ tx(`và ${errorRows.length - 10} dòng lỗi nữa`, `and ${errorRows.length - 10} more invalid rows`) }}</li>
          </ul>
          <Table v-if="validRows.length" size="small" style="margin-top: 12px"
            :data-source="parsed.filter((p) => p.row).slice(0, 8)"
            :columns="previewColumns" :pagination="false" row-key="line">
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'amount'">{{ formatMoney(record.row.amount) }}</template>
              <template v-else-if="column.key === 'line'">{{ record.line }}</template>
              <template v-else>{{ record.row[String(column.key)] || '—' }}</template>
            </template>
          </Table>
          <p v-if="validRows.length > 8" style="color: #888">
            {{ tx(`…và ${validRows.length - 8} dòng hợp lệ nữa sẽ được import.`, `…and ${validRows.length - 8} more valid rows will be imported.`) }}
          </p>
        </template>
        <Space style="margin-top: 12px">
          <Button type="primary" v-access:code="PERM" :loading="importing"
            :disabled="!validRows.length" @click="submitImport">
            {{ tx(`Import ${validRows.length} giao dịch & tự đối soát`, `Import ${validRows.length} transactions & auto-reconcile`) }}
          </Button>
          <Button v-if="importText" @click="importText = ''; sourceName = ''">{{ tx('Xoá nội dung dán', 'Clear pasted content') }}</Button>
        </Space>
      </Card>

      <Space wrap style="margin: 16px 0">
        <RadioGroup v-model:value="filters.status" button-style="solid" @change="load">
          <Radio value="">{{ tx('Tất cả', 'All') }}</Radio>
          <Radio v-for="(m, k) in statusMeta" :key="k" :value="k">{{ tx(m.vi, m.en) }}</Radio>
        </RadioGroup>
        <Input v-model:value="filters.keyword" allow-clear style="width: 300px"
          :placeholder="tx('Tìm mã GD, nội dung, người gửi, hoá đơn, học viên…', 'Search ref, content, sender, invoice, student…')"
          @press-enter="load" @change="(e: any) => { if (!e.target.value) load(); }" />
        <Button type="primary" @click="load">{{ t('search') }}</Button>
      </Space>

      <Alert v-if="error" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('Không tải được danh sách giao dịch đối soát', 'Failed to load reconciliation transactions')"
        :description="error">
        <template #action><Button size="small" @click="load">{{ t('retry') }}</Button></template>
      </Alert>

      <Table v-else class="recon-table" :data-source="items" :columns="columns" row-key="id" size="small"
        :scroll="{ x: 1100 }"
        :pagination="{ pageSize: 20, showTotal: (n: number) => `${t('total')}: ${n}` }">
        <template #emptyText>
          <Empty :description="filters.status === 'unmatched'
            ? tx('Không còn giao dịch chưa khớp. Đối soát đã sạch!', 'No unmatched transactions left. All reconciled!')
            : tx('Chưa có giao dịch nào. Hãy import sao kê ở phía trên để bắt đầu đối soát.', 'No transactions yet. Import a bank statement above to start reconciling.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'transactionRef'">
            <strong class="cell-ellipsis" :title="record.transactionRef || undefined">{{ record.transactionRef || '—' }}</strong>
          </template>
          <template v-else-if="column.key === 'amount'"><strong>{{ formatMoney(record.amount) }}</strong></template>
          <template v-else-if="column.key === 'transferContent'">
            <span class="cell-wrap" :title="record.transferContent || undefined">{{ record.transferContent || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'senderName'">
            <span class="cell-wrap" :title="record.senderName || undefined">{{ record.senderName || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'transactionDate'">
            <span class="cell-wrap">{{ shortDate(record.transactionDate || record.createdAt) }}</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <Tag class="status-tag" :color="statusMeta[statusOf(record as EcBankTransaction)].color">
              {{ tx(statusMeta[statusOf(record as EcBankTransaction)].vi, statusMeta[statusOf(record as EcBankTransaction)].en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'matchReason'">
            <span class="cell-wrap" :title="record.matchReason || undefined">{{ record.matchReason || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'invoiceCode'">
            <span class="cell-ellipsis" :title="record.invoiceCode || undefined">{{ record.invoiceCode || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'studentName'">
            <span class="cell-wrap" :title="record.studentName || undefined">{{ record.studentName || '—' }}</span>
          </template>
          <template v-else-if="column.key === 'actions'">
            <!-- Backend chỉ cho match/ignore dòng unmatched; partial/matched/ignored
                 bấm sẽ lỗi AlreadyProcessed nên không hiện nút cho các trạng thái đó. -->
            <div v-if="statusOf(record as EcBankTransaction) === 'unmatched'" class="row-actions">
              <Button size="small" type="primary" v-access:code="PERM_EDIT"
                @click="openMatch(record as EcBankTransaction)">
                {{ tx('Khớp thủ công', 'Match manually') }}
              </Button>
              <Button size="small" danger v-access:code="PERM_EDIT"
                @click="openIgnore(record as EcBankTransaction)">
                {{ tx('Bỏ qua', 'Ignore') }}
              </Button>
            </div>
            <span v-else style="color: #888"
              :title="tx('Đã xử lý — không thao tác thêm được', 'Already processed — no further action')">—</span>
          </template>
        </template>
      </Table>
    </Spin>

    <Modal v-model:open="matchOpen" :width="860" :confirm-loading="matchSaving"
      :ok-button-props="{ disabled: !selectedInvoiceId }"
      :title="tx('Khớp thủ công với hoá đơn còn nợ', 'Manually match to an open invoice')"
      :ok-text="tx('Xác nhận khớp', 'Confirm match')" :cancel-text="t('cancel')" @ok="submitMatch">
      <Alert v-if="matchRow" type="info" show-icon style="margin-bottom: 12px"
        :message="tx(`Giao dịch ${matchRow.transactionRef} — ${formatMoney(matchRow.amount)} — ${matchRow.transferContent || ''}${matchRow.senderName ? ` — người gửi: ${matchRow.senderName}` : ''}`,
          `Transaction ${matchRow.transactionRef} — ${formatMoney(matchRow.amount)} — ${matchRow.transferContent || ''}${matchRow.senderName ? ` — sender: ${matchRow.senderName}` : ''}`)" />
      <Space wrap style="margin-bottom: 12px">
        <Input v-model:value="invoiceKeyword" allow-clear style="width: 320px"
          :placeholder="tx('Tìm hoá đơn theo mã hoặc tên học viên…', 'Search invoices by code or student…')"
          @press-enter="searchInvoices" />
        <Button type="primary" :loading="invoiceLoading" @click="searchInvoices">{{ t('search') }}</Button>
      </Space>
      <Alert v-if="invoiceError" type="error" show-icon style="margin-bottom: 12px"
        :message="tx('Không tải được danh sách hoá đơn còn nợ', 'Failed to load open invoices')"
        :description="invoiceError">
        <template #action><Button size="small" @click="searchInvoices">{{ t('retry') }}</Button></template>
      </Alert>
      <Spin :spinning="invoiceLoading">
        <Table :data-source="openInvoices" :columns="invoiceColumns" row-key="id" size="small"
          :pagination="{ pageSize: 8 }"
          :custom-row="(r: EcOpenInvoice) => ({ onClick: () => { selectedInvoiceId = r.id; }, style: { cursor: 'pointer' } })">
          <template #emptyText>
            <Empty :description="tx('Không có hoá đơn còn nợ phù hợp. Thử từ khoá khác.', 'No matching open invoices. Try another keyword.')" />
          </template>
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'pick'">
              <Radio :checked="selectedInvoiceId === record.id" @change="selectedInvoiceId = record.id" />
            </template>
            <template v-else-if="column.key === 'code'"><strong>{{ record.code || record.id }}</strong>
              <Tag v-if="record.status" style="margin-left: 6px">{{ record.status }}</Tag></template>
            <template v-else-if="column.key === 'studentName'">{{ record.studentName || '—' }}</template>
            <template v-else-if="column.key === 'amount'">{{ formatMoney(record.amount) }}</template>
            <template v-else-if="column.key === 'paidAmount'">{{ formatMoney(record.paidAmount ?? 0) }}</template>
            <template v-else-if="column.key === 'remaining'"><strong>{{ formatMoney(remainingOf(record as EcOpenInvoice)) }}</strong></template>
            <template v-else-if="column.key === 'dueDate'">{{ shortDay(record.dueDate) }}</template>
          </template>
        </Table>
      </Spin>
      <Alert v-if="matchHint" :type="matchHint.type" show-icon
        style="margin-top: 12px" :message="matchHint.text" />
    </Modal>

    <Modal v-model:open="ignoreOpen" :confirm-loading="ignoreSaving"
      :title="tx('Bỏ qua giao dịch này?', 'Ignore this transaction?')"
      :ok-text="tx('Xác nhận bỏ qua', 'Confirm ignore')" :cancel-text="t('cancel')"
      :ok-button-props="{ danger: true }" @ok="submitIgnore">
      <p v-if="ignoreRow">
        <strong>{{ ignoreRow.transactionRef }}</strong> — {{ formatMoney(ignoreRow.amount) }}
        <br />{{ ignoreRow.transferContent || '' }}
      </p>
      <p style="color: #666">
        {{ tx('Giao dịch sẽ không được tính vào học phí. Lý do được lưu lại để kiểm toán.',
          'This transaction will not count toward tuition. The reason is kept for auditing.') }}
      </p>
      <Form layout="vertical">
        <FormItem :label="tx('Lý do bỏ qua (bắt buộc)', 'Reason (required)')">
          <Textarea v-model:value="ignoreReason" :rows="3"
            :placeholder="tx('VD: Thu hộ tiền đồng phục, không phải học phí', 'E.g. Uniform fee collected on behalf, not tuition')" />
        </FormItem>
      </Form>
    </Modal>
  </Card>
</template>

<style scoped>
/* Bảng giao dịch: mọi ô nằm trong width cột đã khai báo, không tràn/đè cột kề. */
.recon-table :deep(.ant-table-cell) {
  vertical-align: top;
  overflow-wrap: anywhere;
}
.cell-wrap {
  display: block;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.45;
}
.cell-ellipsis {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.status-tag {
  margin-inline-end: 0;
  white-space: normal;
  text-align: center;
  line-height: 1.35;
}
/* Hai nút xếp dọc, vừa cột Thao tác 124px thay vì tràn ngang đè cột Học viên. */
.row-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}
.row-actions :deep(.ant-btn) {
  width: 100%;
  padding-inline: 6px;
  white-space: normal;
  height: auto;
  min-height: 24px;
  line-height: 1.3;
}
</style>
