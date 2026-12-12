<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Nội dung & duyệt câu hỏi (B16) — tab con trong trang Khóa học & Ngân hàng
 * câu hỏi (CoursesPage), ngay sau tab "Ngân hàng câu hỏi (10 loại)".
 * Contract (api/english-center/questions, camelCase):
 *   GET  content-overview -> { totalQuestions, byStatus: { draft, pendingReview,
 *          approved, rejected }, stages: [{ stageId, code, nameVi, nameEn,
 *          cefrLevel, questionCount, approvedCount, units: [{ unitId, code,
 *          nameVi, nameEn, chapters: [{ chapterId, code, nameVi, nameEn,
 *          questionCount, approvedCount }] }] }] }
 *   GET  review-queue?reviewStatus=&skipCount&maxResultCount
 *        -> { totalCount, items: [QuestionDto + reviewStatus, reviewNote, reviewedAt] }
 *   POST {id}/submit-review | {id}/approve | {id}/reject { note }
 *   POST bulk-approve { ids } -> { approved, skipped }
 *   POST import (multipart, file .xlsx/.csv)
 *        -> { totalRows, created, skipped, errors: [{ row, message }] }
 *   GET  {id}/preview (đã có từ trước)
 * Câu import vào Nháp (Draft): phải gửi duyệt + duyệt mới tới học viên.
 */
import { computed, onMounted, ref } from 'vue';
import {
  Alert, Button, Card, Col, Empty, Form, FormItem, Modal, Row, Select, Space,
  Spin, Statistic, Table, Tag, Textarea, Upload, message,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import type {
  EcContentOverview, EcQuestion, EcQuestionImportResult,
} from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const num = (v: any) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const fmtNum = (v: any) => num(v).toLocaleString('vi-VN');
function fmtDateTime(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(isEn.value ? 'en-GB' : 'vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
}

const STATUS_META: Record<string, { color: string; vi: string; en: string }> = {
  Draft: { color: 'default', vi: 'Nháp', en: 'Draft' },
  PendingReview: { color: 'gold', vi: 'Chờ duyệt', en: 'Pending review' },
  Approved: { color: 'green', vi: 'Đã duyệt', en: 'Approved' },
  Rejected: { color: 'red', vi: 'Bị từ chối', en: 'Rejected' },
};
const statusMeta = (s?: string) =>
  STATUS_META[String(s ?? '')] ?? { color: 'default', vi: String(s ?? '—'), en: String(s ?? '—') };

const TYPE_LABELS: Record<string, { vi: string; en: string }> = {
  VocabularyMeaningMatch: { vi: 'Ghép từ – nghĩa', en: 'Word–meaning match' },
  WordMeaningMatch: { vi: 'Ghép từ – nghĩa', en: 'Word–meaning match' },
  VocabularyChoice: { vi: 'Trắc nghiệm từ vựng', en: 'Vocabulary choice' },
  MeaningChoice: { vi: 'Trắc nghiệm nghĩa', en: 'Meaning choice' },
  DialogueCompletion: { vi: 'Hoàn thành hội thoại', en: 'Dialogue completion' },
  ReadingComprehension: { vi: 'Đọc hiểu', en: 'Reading comprehension' },
  Comprehension: { vi: 'Đọc hiểu', en: 'Reading comprehension' },
  GrammarTense: { vi: 'Ngữ pháp / thì', en: 'Grammar / tense' },
  SentenceBuilding: { vi: 'Xếp câu / điền từ', en: 'Sentence builder' },
  SentenceBuilder: { vi: 'Xếp câu / điền từ', en: 'Sentence builder' },
  ListeningComprehension: { vi: 'Nghe hiểu', en: 'Listening' },
  Listening: { vi: 'Nghe hiểu', en: 'Listening' },
  SituationResponse: { vi: 'Phản hồi tình huống', en: 'Situation response' },
  InteractiveStory: { vi: 'Truyện tương tác', en: 'Interactive story' },
};
const typeLabel = (type?: string) => {
  const m = TYPE_LABELS[String(type ?? '')];
  return m ? tx(m.vi, m.en) : String(type ?? '—');
};
const SKILL_LABELS: Record<string, { vi: string; en: string }> = {
  Vocabulary: { vi: 'Từ vựng', en: 'Vocabulary' },
  Grammar: { vi: 'Ngữ pháp', en: 'Grammar' },
  Listening: { vi: 'Nghe', en: 'Listening' },
  Reading: { vi: 'Đọc', en: 'Reading' },
  Speaking: { vi: 'Nói', en: 'Speaking' },
  Writing: { vi: 'Viết', en: 'Writing' },
};
const skillLabel = (skill?: string) => {
  const raw = String(skill ?? '');
  const key = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : raw;
  const m = SKILL_LABELS[key];
  return m ? tx(m.vi, m.en) : (raw || '—');
};
const promptOf = (q?: EcQuestion | null) =>
  String(q?.promptVi || q?.promptEn || q?.content || '').trim();

/* ---------- tổng quan nội dung ---------- */
const overview = ref<EcContentOverview | null>(null);
const overviewError = ref('');
const overviewLoading = ref(false);

const kpis = computed(() => {
  const by = overview.value?.byStatus ?? {};
  return [
    { key: 'total', filter: 'PendingReview',
      title: tx('Tổng số câu hỏi', 'Total questions'),
      value: fmtNum(overview.value?.totalQuestions),
      sub: tx('Toàn bộ ngân hàng câu hỏi', 'Whole question bank'), color: '#1677ff' },
    { key: 'draft', filter: 'Draft',
      title: tx('Nháp', 'Draft'), value: fmtNum(by.draft),
      sub: tx('Chưa gửi duyệt (gồm câu mới import)', 'Not submitted yet (incl. imports)'),
      color: num(by.draft) ? '#595959' : undefined },
    { key: 'pendingReview', filter: 'PendingReview',
      title: tx('Chờ duyệt', 'Pending review'), value: fmtNum(by.pendingReview),
      sub: tx('Cần admin duyệt để tới học viên', 'Needs approval to reach students'),
      color: num(by.pendingReview) ? '#d48806' : '#389e0d' },
    { key: 'approved', filter: 'Approved',
      title: tx('Đã duyệt', 'Approved'), value: fmtNum(by.approved),
      sub: tx('Học viên đang học được', 'Live for students'), color: '#389e0d' },
    { key: 'rejected', filter: 'Rejected',
      title: tx('Bị từ chối', 'Rejected'), value: fmtNum(by.rejected),
      sub: tx('Cần sửa rồi gửi duyệt lại', 'Fix and resubmit'),
      color: num(by.rejected) ? '#cf1322' : undefined },
  ];
});

interface TreeRow {
  key: string; level: 0 | 1 | 2; name: string; code?: string; cefr?: string;
  total: number; approved: number; isChapter: boolean;
}
const treeRows = computed<TreeRow[]>(() => {
  const rows: TreeRow[] = [];
  const nameOf = (n: any) =>
    String((isEn.value ? n?.nameEn || n?.nameVi : n?.nameVi || n?.nameEn) || n?.code || '—');
  for (const stage of overview.value?.stages ?? []) {
    const units = stage.units ?? [];
    const stageTotal = stage.questionCount ?? units.reduce(
      (s, u) => s + (u.chapters ?? []).reduce((a, c) => a + num(c.questionCount), 0), 0);
    const stageApproved = stage.approvedCount ?? units.reduce(
      (s, u) => s + (u.chapters ?? []).reduce((a, c) => a + num(c.approvedCount), 0), 0);
    rows.push({
      key: `s-${stage.stageId}`, level: 0, name: nameOf(stage), code: stage.code,
      cefr: stage.cefrLevel, total: num(stageTotal), approved: num(stageApproved),
      isChapter: false,
    });
    for (const unit of units) {
      const chapters = unit.chapters ?? [];
      rows.push({
        key: `u-${unit.unitId}`, level: 1, name: nameOf(unit), code: unit.code,
        total: num(unit.questionCount ?? chapters.reduce((a, c) => a + num(c.questionCount), 0)),
        approved: num(unit.approvedCount ?? chapters.reduce((a, c) => a + num(c.approvedCount), 0)),
        isChapter: false,
      });
      for (const chapter of chapters) {
        rows.push({
          key: `c-${chapter.chapterId}`, level: 2, name: nameOf(chapter),
          code: chapter.code, total: num(chapter.questionCount),
          approved: num(chapter.approvedCount), isChapter: true,
        });
      }
    }
  }
  return rows;
});
const firstChapterCode = computed(() =>
  treeRows.value.find((r) => r.isChapter && r.code)?.code || 'CH-001');

async function copyCode(code?: string) {
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code);
    message.success(tx(`Đã sao chép mã chương “${code}” — dán vào cột chapterCode khi import.`,
      `Chapter code “${code}” copied — paste it into the chapterCode column when importing.`));
  } catch {
    message.info(tx(`Mã chương: ${code}`, `Chapter code: ${code}`));
  }
}

async function loadOverview() {
  overviewLoading.value = true;
  overviewError.value = '';
  try { overview.value = await api.questionContentOverview(); }
  catch (e) {
    overview.value = null;
    overviewError.value = ecErrorMessage(e,
      tx('Không tải được tổng quan nội dung', 'Failed to load content overview'));
  } finally { overviewLoading.value = false; }
}

/* ---------- hàng đợi duyệt ---------- */
const items = ref<EcQuestion[]>([]);
const totalCount = ref(0);
const queueError = ref('');
const queueLoading = ref(false);
// Backend: reviewStatus trống = PendingReview nên UI luôn lọc đúng 1 trạng thái.
const statusFilter = ref<string>('PendingReview');
const page = ref(1);
const pageSize = ref(20);
const selectedKeys = ref<string[]>([]);
const busyId = ref('');
const bulkLoading = ref(false);

const statusOptions = computed(() => [
  { value: 'PendingReview', label: tx('Chờ duyệt', 'Pending review') },
  { value: 'Draft', label: tx('Nháp', 'Draft') },
  { value: 'Approved', label: tx('Đã duyệt', 'Approved') },
  { value: 'Rejected', label: tx('Bị từ chối', 'Rejected') },
]);

async function loadQueue() {
  queueLoading.value = true;
  queueError.value = '';
  try {
    const res = await api.questionReviewQueue({
      reviewStatus: statusFilter.value,
      skipCount: (page.value - 1) * pageSize.value,
      maxResultCount: pageSize.value,
    });
    items.value = res.items ?? [];
    totalCount.value = num(res.totalCount);
  } catch (e) {
    items.value = []; totalCount.value = 0;
    queueError.value = ecErrorMessage(e,
      tx('Không tải được hàng đợi duyệt', 'Failed to load the review queue'));
  } finally { queueLoading.value = false; }
}
async function loadAll() { await Promise.all([loadOverview(), loadQueue()]); }
function applyFilter(filter: string) {
  statusFilter.value = filter;
  page.value = 1;
  selectedKeys.value = [];
  loadQueue();
}
function onTableChange(pagination: any) {
  page.value = pagination?.current ?? 1;
  pageSize.value = pagination?.pageSize ?? 20;
  selectedKeys.value = [];
  loadQueue();
}
const rowSelection = computed(() => ({
  selectedRowKeys: selectedKeys.value,
  onChange: (keys: any[]) => { selectedKeys.value = keys.map(String); },
  getCheckboxProps: (record: EcQuestion) => ({
    disabled: record.reviewStatus === 'Approved',
  }),
}));

async function runAction(q: EcQuestion, action: 'submit' | 'approve') {
  busyId.value = q.id;
  try {
    if (action === 'submit') {
      await api.submitQuestionReview(q.id);
      message.success(tx('Đã gửi duyệt câu hỏi — chờ admin duyệt để tới học viên.',
        'Question submitted for review.'));
    } else {
      await api.approveQuestion(q.id);
      message.success(tx('Đã duyệt câu hỏi — học viên học được ngay.',
        'Question approved — now live for students.'));
    }
    selectedKeys.value = selectedKeys.value.filter((k) => k !== q.id);
    await loadAll();
  } catch (e) {
    message.error(ecErrorMessage(e, action === 'submit'
      ? tx('Không gửi duyệt được câu hỏi', 'Failed to submit the question')
      : tx('Không duyệt được câu hỏi', 'Failed to approve the question')));
  } finally { busyId.value = ''; }
}
function bulkApprove() {
  const ids = [...selectedKeys.value];
  if (!ids.length) return;
  Modal.confirm({
    title: tx(`Duyệt hàng loạt ${fmtNum(ids.length)} câu hỏi?`,
      `Bulk-approve ${fmtNum(ids.length)} questions?`),
    content: tx('Câu Nháp/Chờ duyệt sẽ được duyệt và tới học viên ngay; câu đã duyệt/bị từ chối sẽ bị bỏ qua.',
      'Draft/pending questions go live for students immediately; approved/rejected ones are skipped.'),
    okText: tx('Duyệt hàng loạt', 'Bulk approve'),
    cancelText: t('cancel'),
    async onOk() {
      bulkLoading.value = true;
      try {
        const res = await api.bulkApproveQuestions(ids);
        message.success(tx(
          `Đã duyệt ${fmtNum(res.approved)} câu, bỏ qua ${fmtNum(res.skipped)} câu.`,
          `Approved ${fmtNum(res.approved)}, skipped ${fmtNum(res.skipped)}.`));
        selectedKeys.value = [];
        await loadAll();
      } catch (e) {
        message.error(ecErrorMessage(e,
          tx('Không duyệt hàng loạt được', 'Bulk approval failed')));
      } finally { bulkLoading.value = false; }
    },
  });
}

/* ---------- từ chối kèm lý do ---------- */
const rejectOpen = ref(false);
const rejectSaving = ref(false);
const rejectTarget = ref<EcQuestion | null>(null);
const rejectNote = ref('');
function openReject(q: EcQuestion) {
  rejectTarget.value = q;
  rejectNote.value = '';
  rejectOpen.value = true;
}
async function submitReject() {
  const target = rejectTarget.value;
  const note = rejectNote.value.trim();
  if (!target) return;
  if (!note) {
    message.warning(tx('Vui lòng nhập lý do từ chối để người soạn biết cần sửa gì.',
      'Please enter a rejection reason so the author knows what to fix.'));
    return;
  }
  rejectSaving.value = true;
  try {
    await api.rejectQuestion(target.id, note);
    message.success(tx('Đã từ chối câu hỏi kèm lý do — người soạn sửa xong gửi duyệt lại.',
      'Question rejected with a reason — the author can fix and resubmit.'));
    rejectOpen.value = false;
    selectedKeys.value = selectedKeys.value.filter((k) => k !== target.id);
    await loadAll();
  } catch (e) {
    message.error(ecErrorMessage(e,
      tx('Không từ chối được câu hỏi', 'Failed to reject the question')));
  } finally { rejectSaving.value = false; }
}

/* ---------- xem trước như học viên ---------- */
const previewOpen = ref(false);
const previewLoading = ref(false);
const previewError = ref('');
const preview = ref<EcQuestion | null>(null);
const showAnswer = ref(false);

async function openPreview(q: EcQuestion) {
  previewOpen.value = true;
  showAnswer.value = false; // không lộ đáp án ngay khi mở
  previewError.value = '';
  preview.value = q; // hiện ngay dữ liệu hàng đợi, preview API bổ sung sau
  previewLoading.value = true;
  try {
    const res = await api.questionPreview(q.id);
    if (res && typeof res === 'object' && Object.keys(res).length)
      // Preview API xoá correctAnswer như học viên thấy; giữ bản từ hàng
      // đợi để nút "Hiện đáp án (chỉ admin)" vẫn kiểm tra được.
      preview.value = { ...q, ...res, correctAnswer: res.correctAnswer || q.correctAnswer };
  } catch (e) {
    previewError.value = ecErrorMessage(e,
      tx('Không tải được bản xem trước đầy đủ — đang hiện dữ liệu trong hàng đợi.',
        'Full preview unavailable — showing queue data instead.'));
  } finally { previewLoading.value = false; }
}

function parseOptions(q: EcQuestion | null): any[] {
  if (!q) return [];
  let raw: any = q.options ?? q.optionsJson;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];
    try { raw = JSON.parse(text); } catch { return [text]; }
  }
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    for (const key of ['options', 'choices', 'pairs', 'items', 'words']) {
      if (Array.isArray(raw[key])) return raw[key];
    }
    return Object.entries(raw).map(([left, right]) => ({ left, right }));
  }
  return [];
}
const previewOptions = computed(() => parseOptions(preview.value));
const optionText = (item: any): string => {
  if (item === null || item === undefined) return '';
  if (typeof item !== 'object') return String(item);
  return String(item.text ?? (isEn.value ? item.textEn || item.textVi : item.textVi || item.textEn)
    ?? item.label ?? item.value ?? item.content
    ?? item.title ?? item.option ?? item.word ?? '');
};
const optionPair = (item: any): { left: string; right: string } | null => {
  if (!item || typeof item !== 'object') return null;
  const left = item.left ?? item.word ?? item.en ?? item.term ?? item.question;
  const right = item.right ?? item.meaning ?? item.vi ?? item.definition ?? item.answer;
  return left !== undefined && right !== undefined
    ? { left: String(left), right: String(right) } : null;
};
const previewPairs = computed(() =>
  previewOptions.value.map(optionPair).filter(Boolean) as { left: string; right: string }[]);
const isPairPreview = computed(() =>
  previewPairs.value.length > 0
  && previewPairs.value.length === previewOptions.value.length);
const isChipPreview = computed(() =>
  ['SentenceBuilder', 'SentenceBuilding'].includes(String(preview.value?.type ?? ''))
  && !isPairPreview.value);
const correctText = computed(() =>
  String(preview.value?.correctAnswer || preview.value?.correctOption || '').trim());
const explanationText = computed(() => {
  const q = preview.value;
  if (!q) return '';
  return String((isEn.value ? q.explanationEn || q.explanationVi : q.explanationVi || q.explanationEn)
    || q.explanation || '').trim();
});
function isCorrectOption(item: any, index: number): boolean {
  if (!showAnswer.value || !correctText.value) return false;
  const correct = correctText.value.toLowerCase();
  const letter = String.fromCharCode(65 + index).toLowerCase();
  const itemId = item && typeof item === 'object' ? String(item.id ?? '').toLowerCase() : '';
  try {
    const parsed = JSON.parse(correctText.value);
    const ids = [...(parsed?.optionIds ?? []), ...(parsed?.sequence ?? [])]
      .map((x: any) => String(x).toLowerCase());
    if (ids.length) return ids.includes(itemId) || ids.includes(letter);
    if (parsed?.text) return String(parsed.text).trim().toLowerCase()
      === optionText(item).trim().toLowerCase();
  } catch { /* đáp án text thuần, so khớp bên dưới */ }
  return correct === letter
    || (itemId !== '' && correct === itemId)
    || correct === optionText(item).trim().toLowerCase()
    || correct === String(index) || correct === String(index + 1);
}
const previewPromptVi = computed(() =>
  String(preview.value?.promptVi || preview.value?.content || '').trim());
const previewPromptEn = computed(() => {
  const en = String(preview.value?.promptEn || '').trim();
  return en && en !== previewPromptVi.value ? en : '';
});
const previewPassage = computed(() =>
  String(preview.value?.passage || preview.value?.readingText || '').trim());
const previewFallbackJson = computed(() => {
  if (previewOptions.value.length || !preview.value) return '';
  const { id, creationTime, ...rest } = preview.value as any;
  return JSON.stringify(rest, null, 2);
});

/* ---------- import Excel/CSV ---------- */
const IMPORT_COLUMNS = [
  'chapterCode', 'type', 'skill', 'cefrLevel', 'promptVi', 'promptEn',
  'optionA', 'optionB', 'optionC', 'optionD', 'correctOption', 'optionsJson',
  'correctAnswer', 'explanationVi', 'explanationEn',
];
const importing = ref(false);
const importFileName = ref('');
const importResult = ref<EcQuestionImportResult | null>(null);
const importError = ref('');

function csvEscape(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
function downloadTemplate() {
  const chapterCode = firstChapterCode.value;
  const rows = [
    IMPORT_COLUMNS,
    [chapterCode, 'VocabularyChoice', 'Vocabulary', 'A1',
      'Chọn từ tiếng Anh đúng nghĩa với “quả táo”',
      'Choose the English word that means “quả táo”',
      'Apple', 'Banana', 'Orange', 'Grape', 'A', '', '',
      'Apple nghĩa là quả táo.', 'Apple means quả táo.'],
    [chapterCode, 'GrammarTense', 'Grammar', 'A2',
      'Chọn dạng đúng của động từ: She ___ to school every day.',
      'Choose the correct verb form: She ___ to school every day.',
      'go', 'goes', 'going', 'gone', 'B', '', '',
      'Chủ ngữ ngôi thứ ba số ít (she) dùng “goes” ở hiện tại đơn.',
      'Third person singular (she) takes “goes” in the present simple.'],
  ];
  // BOM UTF-8 để Excel đọc đúng tiếng Việt.
  const csv = `﻿${rows.map((r) => r.map(csvEscape).join(',')).join('\r\n')}\r\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mau-nhap-cau-hoi.csv';
  a.click();
  URL.revokeObjectURL(url);
  message.success(tx(
    `Đã tải file mẫu CSV (chapterCode mẫu: ${chapterCode}). Sửa nội dung rồi tải lên để import.`,
    `CSV template downloaded (sample chapterCode: ${chapterCode}). Edit it, then upload to import.`));
}
function onImportFile(file: any) {
  const name = String(file?.name ?? '');
  if (!/\.(xlsx|csv)$/i.test(name)) {
    message.error(tx('Chỉ nhận file .xlsx hoặc .csv. Hãy tải file mẫu CSV để đúng định dạng.',
      'Only .xlsx or .csv files are accepted. Download the CSV template for the right format.'));
    return false;
  }
  if (num(file?.size) > 2 * 1024 * 1024) {
    message.error(tx('File quá lớn (tối đa 2 MB). Hãy chia nhỏ file rồi import từng phần.',
      'File too large (max 2 MB). Split it and import in parts.'));
    return false;
  }
  importFileName.value = name;
  void doImport(file as File);
  return false; // tự upload qua api, không dùng action mặc định của Upload
}
async function doImport(file: File) {
  importing.value = true;
  importError.value = '';
  importResult.value = null;
  try {
    importResult.value = await api.importQuestions(file);
    const r = importResult.value;
    message.success(tx(
      `Import xong: tạo ${fmtNum(r.created)} câu Nháp, bỏ qua ${fmtNum(r.skipped)} dòng. Nhớ gửi duyệt/duyệt để câu tới học viên.`,
      `Import done: ${fmtNum(r.created)} draft questions created, ${fmtNum(r.skipped)} rows skipped. Submit/approve them to reach students.`));
    await loadAll();
  } catch (e) {
    importError.value = ecErrorMessage(e,
      tx('Không import được file — kiểm tra lại định dạng theo file mẫu rồi thử lại.',
        'Import failed — check the file against the template and retry.'));
  } finally { importing.value = false; }
}

const treeColumns = computed(() => [
  { title: tx('Học đoạn → Unit → Chương (chủ đề)', 'Stage → Unit → Chapter (topic)'), key: 'name', width: 460 },
  { title: tx('Mã (chapterCode để import)', 'Code (chapterCode for import)'), key: 'code', width: 230 },
  { title: 'CEFR', key: 'cefr', width: 90 },
  { title: tx('Tổng câu', 'Questions'), key: 'total', width: 110 },
  { title: tx('Đã duyệt', 'Approved'), key: 'approved', width: 110 },
  { title: tx('Cảnh báo nội dung', 'Content warnings'), key: 'warnings', width: 320 },
]); // tổng 1320
const queueColumns = computed(() => [
  { title: tx('Câu hỏi', 'Question'), key: 'prompt', width: 380 },
  { title: tx('Loại', 'Type'), key: 'type', width: 180 },
  { title: tx('Kỹ năng', 'Skill'), key: 'skill', width: 110 },
  { title: 'CEFR', key: 'cefrLevel', width: 80 },
  { title: tx('Trạng thái duyệt', 'Review status'), key: 'reviewStatus', width: 150 },
  { title: tx('Ghi chú duyệt', 'Review note'), key: 'reviewNote', width: 220 },
  // Không fixed cột Thao tác: tránh đè cột ở màn hẹp, bảng scroll ngang trong card.
  { title: t('actions'), key: 'actions', width: 340 },
]); // tổng 1460
const importErrorColumns = computed(() => [
  { title: tx('Dòng', 'Row'), key: 'row', width: 100 },
  { title: tx('Lý do lỗi', 'Error'), key: 'message', width: 700 },
]);

onMounted(loadAll);
</script>

<template>
  <Space wrap style="margin-bottom: 12px">
    <Button :loading="overviewLoading || queueLoading" @click="loadAll">{{ t('refresh') }}</Button>
    <span style="color: #888">
      {{ tx('Duyệt nội dung trước khi tới học viên: Nháp → Gửi duyệt → Chờ duyệt → Đã duyệt. Bấm vào thẻ KPI để lọc hàng đợi theo trạng thái.',
        'Review content before it reaches students: Draft → Submit → Pending review → Approved. Click a KPI card to filter the queue.') }}
    </span>
  </Space>

  <Alert v-if="overviewError" type="warning" show-icon style="margin-bottom: 12px"
    :message="tx('Chưa tải được tổng quan nội dung', 'Content overview unavailable')"
    :description="overviewError">
    <template #action><Button size="small" @click="loadOverview">{{ t('retry') }}</Button></template>
  </Alert>

  <Spin :spinning="overviewLoading">
    <Row :gutter="[12, 12]" style="margin-bottom: 16px">
      <Col v-for="k in kpis" :key="k.key" flex="1 1 180px">
        <Card size="small" hoverable
          :style="statusFilter === k.filter && k.key !== 'total'
            ? { borderColor: '#1677ff' } : undefined"
          @click="applyFilter(k.filter)">
          <Statistic :title="k.title" :value="k.value"
            :value-style="k.color ? { color: k.color } : undefined" />
          <div style="color: #888; font-size: 12px">{{ k.sub }}</div>
        </Card>
      </Col>
    </Row>

    <!-- 1. Tổng quan nội dung theo học đoạn → unit → chương -->
    <Card size="small" style="margin-bottom: 16px"
      :title="tx('Tổng quan nội dung theo học đoạn → unit → chương', 'Content overview by stage → unit → chapter')">
      <Table :data-source="treeRows" :columns="treeColumns" size="small" row-key="key"
        :scroll="{ x: 1320 }" :pagination="false">
        <template #emptyText>
          <Empty :description="tx('Chưa có học đoạn/unit/chương nào. Tạo cấu trúc ở các tab Học đoạn, Unit, Chương trước, rồi import câu hỏi theo mã chương.',
            'No stages/units/chapters yet. Create the structure in the Stage, Unit and Chapter tabs, then import questions by chapter code.')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'name'">
            <span :style="{ paddingLeft: `${record.level * 24}px` }">
              <strong v-if="record.level === 0">{{ record.name }}</strong>
              <span v-else-if="record.level === 1" style="font-weight: 600">{{ record.name }}</span>
              <span v-else>{{ record.name }}</span>
            </span>
          </template>
          <template v-else-if="column.key === 'code'">
            <Space v-if="record.code" :size="4">
              <Tag :color="record.isChapter ? 'blue' : 'default'">{{ record.code }}</Tag>
              <Button v-if="record.isChapter" size="small" type="link" style="padding: 0"
                @click="copyCode(record.code)">
                {{ tx('Sao chép', 'Copy') }}
              </Button>
            </Space>
            <span v-else style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'cefr'">
            <Tag v-if="record.cefr" color="purple">{{ record.cefr }}</Tag>
            <span v-else style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'total'">
            <strong>{{ fmtNum(record.total) }}</strong>
          </template>
          <template v-else-if="column.key === 'approved'">
            <strong :style="{ color: record.approved ? '#389e0d' : '#cf1322' }">
              {{ fmtNum(record.approved) }}
            </strong>
          </template>
          <template v-else-if="column.key === 'warnings'">
            <Space v-if="record.isChapter" wrap :size="4">
              <Tag v-if="record.total < 5" color="orange">
                {{ tx(`Ít câu (${fmtNum(record.total)}/5) — bổ sung thêm`, `Few questions (${fmtNum(record.total)}/5)`) }}
              </Tag>
              <Tag v-if="record.approved === 0" color="red">
                {{ tx('Chưa có câu đã duyệt — học viên chưa học được', 'No approved questions — students cannot learn this yet') }}
              </Tag>
              <Tag v-if="record.total >= 5 && record.approved > 0" color="green">
                {{ tx('Đủ nội dung', 'Content OK') }}
              </Tag>
            </Space>
            <span v-else style="color: #999">—</span>
          </template>
        </template>
      </Table>
    </Card>
  </Spin>

  <!-- 2. Hàng đợi duyệt -->
  <Card size="small" style="margin-bottom: 16px"
    :title="tx('Hàng đợi duyệt câu hỏi', 'Question review queue')">
    <Space wrap style="margin-bottom: 12px">
      <Select v-model:value="statusFilter" style="width: 240px"
        :options="statusOptions" @change="applyFilter(statusFilter)" />
      <Button type="primary" v-access:code="['EnglishCenter.Questions.Edit']"
        :disabled="!selectedKeys.length" :loading="bulkLoading" @click="bulkApprove">
        {{ tx(`Duyệt hàng loạt (${fmtNum(selectedKeys.length)} câu đã chọn)`,
          `Bulk approve (${fmtNum(selectedKeys.length)} selected)`) }}
      </Button>
      <span style="color: #888">
        {{ tx('Chọn nhiều câu rồi duyệt hàng loạt; câu đã duyệt không chọn được.',
          'Select multiple questions to bulk-approve; approved ones cannot be selected.') }}
      </span>
    </Space>

    <Alert v-if="queueError" type="error" show-icon style="margin-bottom: 12px"
      :message="tx('Không tải được hàng đợi duyệt', 'Failed to load the review queue')"
      :description="queueError">
      <template #action><Button size="small" @click="loadQueue">{{ t('retry') }}</Button></template>
    </Alert>

    <Spin :spinning="queueLoading">
      <Table :data-source="items" :columns="queueColumns" size="small" row-key="id"
        :row-selection="rowSelection" :scroll="{ x: 1460 }"
        :pagination="{
          current: page, pageSize, total: totalCount, showSizeChanger: true,
          showTotal: (n: number) => `${t('total')}: ${n}`,
        }"
        @change="onTableChange">
        <template #emptyText>
          <Empty :description="statusFilter === 'PendingReview'
            ? tx('Không có câu nào chờ duyệt. Câu ở trạng thái Nháp cần bấm “Gửi duyệt” trước.',
              'Nothing pending review. Draft questions must be submitted first.')
            : tx('Không có câu hỏi nào ở trạng thái này. Import Excel/CSV ở mục dưới để thêm câu mới (vào Nháp).',
              'No questions in this status. Import Excel/CSV below to add new ones (as Draft).')" />
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'prompt'">
            <div class="ec-prompt-cell" :title="promptOf(record as EcQuestion)">
              {{ promptOf(record as EcQuestion) || '—' }}
            </div>
            <div v-if="record.chapterCode || record.chapterName"
              style="color: #888; font-size: 12px">
              {{ tx('Chương', 'Chapter') }}:
              <Tag v-if="record.chapterCode" color="blue">{{ record.chapterCode }}</Tag>
              {{ record.chapterName || '' }}
            </div>
          </template>
          <template v-else-if="column.key === 'type'">
            <Tag>{{ typeLabel(record.type) }}</Tag>
          </template>
          <template v-else-if="column.key === 'skill'">
            {{ skillLabel(record.skill) }}
          </template>
          <template v-else-if="column.key === 'cefrLevel'">
            <Tag v-if="record.cefrLevel || record.level" color="purple">
              {{ record.cefrLevel || record.level }}
            </Tag>
            <span v-else style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'reviewStatus'">
            <Tag :color="statusMeta(record.reviewStatus).color">
              {{ tx(statusMeta(record.reviewStatus).vi, statusMeta(record.reviewStatus).en) }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'reviewNote'">
            <div v-if="record.reviewNote" :style="{
              color: record.reviewStatus === 'Rejected' ? '#cf1322' : undefined,
            }">{{ record.reviewNote }}</div>
            <div v-if="record.reviewedAt" style="color: #888; font-size: 12px">
              {{ fmtDateTime(record.reviewedAt) }}
            </div>
            <span v-if="!record.reviewNote && !record.reviewedAt" style="color: #999">—</span>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space wrap :size="4">
              <Button size="small" @click="openPreview(record as EcQuestion)">
                {{ tx('Xem trước', 'Preview') }}
              </Button>
              <Button v-if="record.reviewStatus === 'Draft' || record.reviewStatus === 'Rejected'"
                size="small" v-access:code="['EnglishCenter.Questions.Edit']"
                :loading="busyId === record.id"
                @click="runAction(record as EcQuestion, 'submit')">
                {{ tx('Gửi duyệt', 'Submit') }}
              </Button>
              <Button v-if="record.reviewStatus === 'PendingReview'"
                size="small" type="primary" v-access:code="['EnglishCenter.Questions.Edit']"
                :loading="busyId === record.id"
                @click="runAction(record as EcQuestion, 'approve')">
                {{ tx('Duyệt', 'Approve') }}
              </Button>
              <Button v-if="record.reviewStatus === 'PendingReview'"
                size="small" danger v-access:code="['EnglishCenter.Questions.Edit']"
                @click="openReject(record as EcQuestion)">
                {{ tx('Từ chối', 'Reject') }}
              </Button>
              <span v-if="record.reviewStatus === 'Approved'" style="color: #389e0d">
                {{ tx('Đang tới học viên', 'Live for students') }}
              </span>
            </Space>
          </template>
        </template>
      </Table>
    </Spin>
  </Card>

  <!-- 4. Import Excel/CSV -->
  <Card size="small" :title="tx('Import câu hỏi từ Excel/CSV', 'Import questions from Excel/CSV')">
    <Alert type="info" show-icon style="margin-bottom: 12px"
      :message="tx('Câu import vào trạng thái Nháp — cần Gửi duyệt rồi Duyệt mới tới học viên.',
        'Imported questions land as Draft — submit and approve them before students see them.')"
      :description="tx(
        `Cột chapterCode lấy ở cây tổng quan phía trên (bấm “Sao chép” cạnh mã chương). Các cột: ${IMPORT_COLUMNS.join(', ')}. Đáp án khai 1 trong 2 cách: optionA–D + correctOption (A/B/C/D, để trống optionsJson + correctAnswer), hoặc optionsJson + correctAnswer đi cùng nhau. Loại câu hỏi (type): ${Object.keys(TYPE_LABELS).join(', ')}.`,
        `Take chapterCode from the overview tree above (click “Copy” next to a chapter code). Columns: ${IMPORT_COLUMNS.join(', ')}. Answers: either optionA–D + correctOption (A/B/C/D, leave optionsJson + correctAnswer empty), or optionsJson + correctAnswer together. Question types: ${Object.keys(TYPE_LABELS).join(', ')}.`)" />
    <Space wrap>
      <Button @click="downloadTemplate">
        {{ tx('Tải file mẫu CSV', 'Download CSV template') }}
      </Button>
      <Upload accept=".xlsx,.csv" :show-upload-list="false" :before-upload="onImportFile">
        <Button type="primary" v-access:code="['EnglishCenter.Questions.Create']"
          :loading="importing">
          {{ importing
            ? tx('Đang import…', 'Importing…')
            : tx('Tải lên file .xlsx/.csv để import', 'Upload .xlsx/.csv to import') }}
        </Button>
      </Upload>
      <span v-if="importFileName" style="color: #888">{{ importFileName }}</span>
    </Space>

    <Alert v-if="importError" type="error" show-icon style="margin-top: 12px"
      :message="tx('Import thất bại', 'Import failed')" :description="importError" />
    <template v-if="importResult">
      <Alert show-icon style="margin-top: 12px"
        :type="num(importResult.skipped) ? 'warning' : 'success'"
        :message="tx(
          `Kết quả import: ${fmtNum(importResult.totalRows)} dòng — tạo ${fmtNum(importResult.created)} câu Nháp, bỏ qua ${fmtNum(importResult.skipped)} dòng.`,
          `Import result: ${fmtNum(importResult.totalRows)} rows — ${fmtNum(importResult.created)} drafts created, ${fmtNum(importResult.skipped)} rows skipped.`)"
        :description="tx('Câu mới đang ở Nháp: lọc hàng đợi theo “Nháp”, chọn câu rồi Gửi duyệt/Duyệt hàng loạt.',
          'New questions are Draft: filter the queue by “Draft”, select and submit/bulk-approve.')" />
      <Table v-if="(importResult.errors ?? []).length"
        :data-source="importResult.errors" :columns="importErrorColumns" size="small"
        row-key="row" style="margin-top: 12px" :scroll="{ x: 800, y: 320 }"
        :pagination="false">
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'row'"><strong>{{ record.row ?? '—' }}</strong></template>
          <template v-else-if="column.key === 'message'">{{ record.message || '—' }}</template>
        </template>
      </Table>
    </template>
  </Card>

  <!-- 3. Xem trước như học viên (đáp án ẩn mặc định) -->
  <Modal v-model:open="previewOpen" width="760px" :footer="null"
    :title="tx('Xem trước như học viên', 'Preview as student')">
    <Spin :spinning="previewLoading">
      <Alert v-if="previewError" type="warning" show-icon style="margin-bottom: 12px"
        :message="previewError" />
      <template v-if="preview">
        <Space wrap style="margin-bottom: 12px">
          <Tag>{{ typeLabel(preview.type) }}</Tag>
          <Tag v-if="preview.skill">{{ skillLabel(preview.skill) }}</Tag>
          <Tag v-if="preview.cefrLevel || preview.level" color="purple">
            {{ preview.cefrLevel || preview.level }}
          </Tag>
          <Tag v-if="preview.reviewStatus" :color="statusMeta(preview.reviewStatus).color">
            {{ tx(statusMeta(preview.reviewStatus).vi, statusMeta(preview.reviewStatus).en) }}
          </Tag>
          <Tag v-if="preview.chapterCode" color="blue">{{ preview.chapterCode }}</Tag>
        </Space>
        <Alert v-if="preview.reviewStatus === 'Rejected' && preview.reviewNote"
          type="error" show-icon style="margin-bottom: 12px"
          :message="tx(`Lý do từ chối: ${preview.reviewNote}`, `Rejection reason: ${preview.reviewNote}`)" />

        <img v-if="preview.imageUrl" :src="preview.imageUrl" alt=""
          style="max-width: 100%; border-radius: 8px; margin-bottom: 12px">
        <div v-if="previewPassage" class="ec-passage">{{ previewPassage }}</div>
        <div v-if="preview.audioUrl" style="margin-bottom: 12px">
          <audio :src="preview.audioUrl" controls style="width: 100%" />
        </div>
        <div v-if="preview.audioText" class="ec-passage">
          <strong>{{ tx('Nội dung nghe (chỉ admin thấy):', 'Listening script (admin only):') }}</strong>
          {{ preview.audioText }}
        </div>

        <p v-if="previewPromptVi" style="font-size: 16px; font-weight: 600">
          {{ previewPromptVi }}
        </p>
        <p v-if="previewPromptEn" style="color: #888">{{ previewPromptEn }}</p>

        <!-- ghép cặp -->
        <div v-if="isPairPreview" class="ec-pairs">
          <template v-for="(pair, i) in previewPairs" :key="i">
            <div class="ec-pair-cell">{{ pair.left }}</div>
            <div class="ec-pair-arrow">↔</div>
            <div class="ec-pair-cell">{{ pair.right }}</div>
          </template>
        </div>
        <!-- xếp câu / điền từ: chip từ -->
        <Space v-else-if="isChipPreview" wrap style="margin: 8px 0">
          <Tag v-for="(item, i) in previewOptions" :key="i"
            :color="isCorrectOption(item, i) ? 'green' : 'blue'"
            style="font-size: 14px; padding: 4px 10px">
            {{ optionText(item) }}
          </Tag>
        </Space>
        <!-- trắc nghiệm / lựa chọn -->
        <div v-else-if="previewOptions.length" class="ec-options">
          <div v-for="(item, i) in previewOptions" :key="i"
            class="ec-option" :class="{ 'ec-option-correct': isCorrectOption(item, i) }">
            <strong>{{ String.fromCharCode(65 + i) }}.</strong>
            <span>{{ optionText(item) || JSON.stringify(item) }}</span>
            <Tag v-if="isCorrectOption(item, i)" color="green">
              {{ tx('Đáp án đúng', 'Correct') }}
            </Tag>
          </div>
        </div>
        <pre v-else-if="previewFallbackJson" class="ec-json">{{ previewFallbackJson }}</pre>
        <Empty v-else :description="tx('Câu hỏi chưa có lựa chọn để hiển thị.',
          'This question has no options to display.')" />

        <div style="margin-top: 16px">
          <Button @click="showAnswer = !showAnswer">
            {{ showAnswer
              ? tx('Ẩn đáp án & giải thích', 'Hide answer & explanation')
              : tx('Hiện đáp án & giải thích (chỉ admin)', 'Show answer & explanation (admin only)') }}
          </Button>
          <Alert v-if="showAnswer" type="success" show-icon style="margin-top: 12px"
            :message="tx(`Đáp án đúng: ${correctText || '—'}`, `Correct answer: ${correctText || '—'}`)"
            :description="explanationText || tx('Chưa có giải thích cho câu này.',
              'No explanation for this question yet.')" />
          <p v-else style="color: #888; margin-top: 8px">
            {{ tx('Đáp án đang ẩn như khi học viên làm bài — bấm nút trên để kiểm tra.',
              'The answer is hidden as students see it — click above to check.') }}
          </p>
        </div>
      </template>
    </Spin>
  </Modal>

  <!-- Từ chối kèm lý do bắt buộc -->
  <Modal v-model:open="rejectOpen" :confirm-loading="rejectSaving"
    :title="tx('Từ chối câu hỏi', 'Reject question')"
    :ok-text="tx('Từ chối', 'Reject')" :cancel-text="t('cancel')"
    :ok-button-props="{ danger: true, disabled: !rejectNote.trim() }"
    @ok="submitReject">
    <p v-if="rejectTarget" class="ec-prompt-cell" :title="promptOf(rejectTarget)">
      {{ promptOf(rejectTarget) || '—' }}
    </p>
    <Form layout="vertical">
      <FormItem :label="tx('Lý do từ chối', 'Rejection reason')" required>
        <Textarea v-model:value="rejectNote" :rows="3"
          :placeholder="tx('VD: Đáp án đúng bị sai / thiếu giải thích / trùng câu đã có / sai CEFR…',
            'E.g. Wrong correct answer / missing explanation / duplicate / wrong CEFR…')" />
      </FormItem>
    </Form>
  </Modal>
</template>

<style scoped>
.ec-prompt-cell {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  word-break: break-word;
}
.ec-passage {
  padding: 12px;
  margin-bottom: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  background: rgb(128 128 128 / 8%);
  border-radius: 8px;
}
.ec-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0;
}
.ec-option {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  word-break: break-word;
  border: 1px solid rgb(128 128 128 / 25%);
  border-radius: 8px;
}
.ec-option-correct {
  background: rgb(56 158 13 / 10%);
  border-color: #389e0d;
}
.ec-pairs {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px;
  align-items: center;
  margin: 8px 0;
}
.ec-pair-cell {
  padding: 10px 12px;
  word-break: break-word;
  border: 1px solid rgb(128 128 128 / 25%);
  border-radius: 8px;
}
.ec-pair-arrow {
  color: #888;
}
.ec-json {
  max-height: 320px;
  padding: 12px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  background: rgb(128 128 128 / 8%);
  border-radius: 8px;
}
</style>
