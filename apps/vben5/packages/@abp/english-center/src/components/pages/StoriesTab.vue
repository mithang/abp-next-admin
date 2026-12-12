<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Truyện & nghe tương tác (B12) — tab trong trang Khóa học & Ngân hàng câu hỏi.
 * Contract: GET stories?stage&includeUnpublished, GET stories/{id}/admin,
 * POST/PUT/DELETE stories[/{id}] — quyền EnglishCenter.Stories.Manage (backend chặn).
 * Soạn script bong bóng thoại theo vai + từ vựng + câu hỏi hiểu bài,
 * preview như học viên và nghe thử TTS (speechSynthesis) theo pitch/rate từng dòng.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  Alert, AutoComplete, Badge, Button, Col, Divider, Drawer, Empty, Form, FormItem,
  Input, InputNumber, Popconfirm, Radio, Row, Select, Space, Spin, Statistic,
  Switch, Table, Tag, Textarea, message,
} from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import {
  STORY_STAGE_LABELS,
  type EcStory, type EcStoryAdmin, type EcStoryBubble, type EcStoryQuestion,
  type EcStorySave, type EcStoryVocabulary,
} from '../../types';

const { t, isEn } = useEcI18n();
const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);

const STAGE_COLORS: Record<number, string> = { 1: 'green', 2: 'blue', 3: 'purple', 4: 'gold' };
const stageLabel = (s?: number) => {
  const l = s ? STORY_STAGE_LABELS[s] : undefined;
  return l && typeof l !== 'string' ? tx(l.vi, l.en) : '—';
};
const COVER_ICONS = ['📖', '🎧', '🌟', '🚀', '🐰', '🦊', '🏫', '🌈', '⚽', '🎂', '✈️', '🐶'];
const ROLE_SUGGESTIONS = ['Narrator', 'Mai', 'Tom', 'Teacher', 'Mom', 'Dad', 'Friend']
  .map((v) => ({ value: v }));
const LEVEL_SUGGESTIONS = ['A1', 'A2', 'B1', 'B2', 'C1'].map((v) => ({ value: v }));

/* ---------- danh sách ---------- */
const stories = ref<EcStory[]>([]);
const loading = ref(false);
const loadError = ref('');
const stageFilter = ref<number | undefined>(undefined);
const search = ref('');
const togglingId = ref('');
const deletingId = ref('');

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return stories.value.filter((s) => {
    if (stageFilter.value && s.stage !== stageFilter.value) return false;
    if (!q) return true;
    return [s.titleVi, s.titleEn, s.level, s.summaryVi, s.summaryEn]
      .some((v) => (v ?? '').toLowerCase().includes(q));
  });
});
const stats = computed(() => [
  { title: tx('Tổng số truyện', 'Total stories'), value: stories.value.length },
  { title: tx('Đã xuất bản', 'Published'), value: stories.value.filter((s) => s.isPublished).length },
  { title: tx('Nghe hôm nay', 'Daily listening'), value: stories.value.filter((s) => s.isDailyToday).length },
  {
    title: tx('Lượt hoàn thành', 'Completions'),
    value: stories.value.reduce((sum, s) => sum + (s.completionCount ?? 0), 0),
  },
]);

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const res = await api.stories(stageFilter.value ? { stage: stageFilter.value } : {});
    stories.value = res.items ?? [];
  } catch (e) {
    stories.value = [];
    loadError.value = ecErrorMessage(e, tx('Không tải được danh sách truyện', 'Failed to load stories'));
  } finally { loading.value = false; }
}
onMounted(load);

const columns = computed<any[]>(() => [
  { title: tx('Truyện', 'Story'), key: 'title', width: 280 },
  { title: tx('Học đoạn', 'Stage'), key: 'stage', width: 130 },
  { title: 'Level', dataIndex: 'level', key: 'level', width: 80 },
  { title: tx('Bong bóng / Câu hỏi', 'Bubbles / Questions'), key: 'counts', width: 150 },
  { title: tx('Thưởng', 'Rewards'), key: 'rewards', width: 150 },
  { title: tx('Lượt hoàn thành', 'Completions'), dataIndex: 'completionCount', key: 'completionCount', width: 120 },
  { title: tx('Xuất bản', 'Published'), key: 'published', width: 130 },
  { title: t('actions'), key: 'actions', width: 170, fixed: 'right' },
]);

/** Bật/tắt xuất bản nhanh: PUT cần đủ body nên lấy chi tiết admin rồi gửi lại. */
async function togglePublish(row: EcStory, checked: boolean) {
  if (!row.id) return;
  togglingId.value = row.id;
  try {
    const detail = await api.storyAdmin(row.id);
    await api.updateStory(row.id, toSave(detail, checked));
    row.isPublished = checked;
    message.success(checked
      ? tx('Đã xuất bản truyện', 'Story published')
      : tx('Đã ẩn truyện khỏi học viên', 'Story unpublished'));
  } catch (e) {
    message.error(ecErrorMessage(e, tx('Không đổi được trạng thái xuất bản', 'Failed to update publish state')));
    await load();
  } finally { togglingId.value = ''; }
}
async function removeStory(row: EcStory) {
  if (!row.id) return;
  deletingId.value = row.id;
  try {
    await api.deleteStory(row.id);
    message.success(t('deleted'));
    await load();
  } catch (e) {
    message.error(ecErrorMessage(e, tx('Không xóa được truyện', 'Failed to delete story')));
  } finally { deletingId.value = ''; }
}

/* ---------- trình soạn ---------- */
interface EditorQuestion { questionVi: string; questionEn: string; options: string[]; correctIndex: number }
const drawerOpen = ref(false);
const editorLoading = ref(false);
const saving = ref(false);
const editingId = ref<string | null>(null);
const formErrors = ref<string[]>([]);
const form = reactive({
  titleVi: '', titleEn: '', stage: 1, level: '',
  summaryVi: '', summaryEn: '', coverIcon: '📖',
  estimatedMinutes: 5, xpReward: 20, spiritStoneReward: 5,
  sortOrder: 0, isPublished: false,
  script: [] as EcStoryBubble[],
  vocabulary: [] as EcStoryVocabulary[],
  questions: [] as EditorQuestion[],
});

const blankBubble = (): EcStoryBubble => ({
  role: 'Narrator', textEn: '', textVi: '', ttsText: '', voicePitch: 1, voiceRate: 1,
});
const blankVocab = (): EcStoryVocabulary => ({ word: '', phonetic: '', meaningVi: '', exampleEn: '' });
const blankQuestion = (): EditorQuestion => ({
  questionVi: '', questionEn: '', options: ['', '', '', ''], correctIndex: 0,
});

function resetForm() {
  Object.assign(form, {
    titleVi: '', titleEn: '', stage: stageFilter.value ?? 1, level: '',
    summaryVi: '', summaryEn: '', coverIcon: '📖',
    estimatedMinutes: 5, xpReward: 20, spiritStoneReward: 5,
    sortOrder: 0, isPublished: false,
    script: [blankBubble()], vocabulary: [], questions: [],
  });
  formErrors.value = [];
}
function openCreate() {
  editingId.value = null;
  resetForm();
  drawerOpen.value = true;
}
async function openEdit(row: EcStory) {
  if (!row.id) return;
  editingId.value = row.id;
  resetForm();
  drawerOpen.value = true;
  editorLoading.value = true;
  try {
    const d = await api.storyAdmin(row.id);
    Object.assign(form, {
      titleVi: d.titleVi ?? '', titleEn: d.titleEn ?? '', stage: d.stage ?? 1,
      level: d.level ?? '', summaryVi: d.summaryVi ?? '', summaryEn: d.summaryEn ?? '',
      coverIcon: d.coverIcon || '📖', estimatedMinutes: d.estimatedMinutes ?? 5,
      xpReward: d.xpReward ?? 0, spiritStoneReward: d.spiritStoneReward ?? 0,
      sortOrder: d.sortOrder ?? 0, isPublished: !!d.isPublished,
      script: (d.script?.length ? d.script : [blankBubble()]).map((b) => ({
        role: b.role ?? 'Narrator', textEn: b.textEn ?? '', textVi: b.textVi ?? '',
        ttsText: b.ttsText && b.ttsText !== b.textEn ? b.ttsText : '',
        voicePitch: b.voicePitch ?? 1, voiceRate: b.voiceRate ?? 1,
      })),
      vocabulary: (d.vocabulary ?? []).map((v) => ({
        word: v.word ?? '', phonetic: v.phonetic ?? '',
        meaningVi: v.meaningVi ?? '', exampleEn: v.exampleEn ?? '',
      })),
      questions: (d.questions ?? []).map((q) => ({
        questionVi: q.questionVi ?? '', questionEn: q.questionEn ?? '',
        options: [0, 1, 2, 3].map((i) => q.options?.[i] ?? ''),
        correctIndex: Math.min(Math.max(q.correctIndex ?? 0, 0), 3),
      })),
    });
  } catch (e) {
    message.error(ecErrorMessage(e, tx('Không tải được chi tiết truyện', 'Failed to load story detail')));
    drawerOpen.value = false;
  } finally { editorLoading.value = false; }
}

function move<T>(list: T[], index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(target, 0, item!);
}
function insertSample() {
  form.script = [
    { role: 'Narrator', textEn: 'One sunny morning, Mai goes to the park.', textVi: 'Một buổi sáng nắng đẹp, Mai đi đến công viên.', ttsText: '', voicePitch: 1, voiceRate: 0.95 },
    { role: 'Mai', textEn: 'Hello, Tom! Do you want to play football?', textVi: 'Chào Tom! Bạn có muốn chơi bóng đá không?', ttsText: '', voicePitch: 1.3, voiceRate: 1 },
    { role: 'Tom', textEn: 'Yes, I do. Let\'s play together!', textVi: 'Có chứ. Cùng chơi nào!', ttsText: '', voicePitch: 0.8, voiceRate: 1 },
  ];
  if (!form.questions.length) {
    form.questions = [{
      questionVi: 'Mai đi đâu vào buổi sáng?', questionEn: 'Where does Mai go in the morning?',
      options: ['To the park', 'To school', 'To the market', 'To the beach'], correctIndex: 0,
    }];
  }
}

/* ---------- validate + lưu ---------- */
function validate(): string[] {
  const errors: string[] = [];
  if (!form.titleVi.trim()) errors.push(tx('Thiếu tiêu đề tiếng Việt của truyện.', 'Vietnamese title is required.'));
  if (![1, 2, 3, 4].includes(form.stage)) errors.push(tx('Học đoạn phải từ 1 đến 4.', 'Stage must be 1–4.'));
  const lines = form.script.filter((b) => b.textEn.trim() || b.textVi?.trim() || b.ttsText?.trim());
  if (!lines.length) {
    errors.push(tx('Kịch bản đang rỗng: thêm ít nhất 1 bong bóng thoại có câu tiếng Anh.', 'Script is empty: add at least one bubble with an English line.'));
  }
  form.script.forEach((b, i) => {
    if ((b.textVi?.trim() || b.ttsText?.trim()) && !b.textEn.trim()) {
      errors.push(tx(`Bong bóng ${i + 1} thiếu câu tiếng Anh (textEn).`, `Bubble ${i + 1} is missing its English line.`));
    }
    if (b.textEn.trim() && !b.role.trim()) {
      errors.push(tx(`Bong bóng ${i + 1} thiếu vai người nói.`, `Bubble ${i + 1} is missing a speaker role.`));
    }
  });
  form.vocabulary.forEach((v, i) => {
    if (!v.word.trim() && (v.phonetic?.trim() || v.meaningVi?.trim() || v.exampleEn?.trim())) {
      errors.push(tx(`Từ vựng ${i + 1} thiếu từ tiếng Anh.`, `Vocabulary ${i + 1} is missing the word.`));
    }
  });
  form.questions.forEach((q, i) => {
    const filled = q.options.filter((o) => o.trim()).length;
    if (!q.questionVi.trim() && !q.questionEn.trim()) {
      errors.push(tx(`Câu hỏi ${i + 1} thiếu nội dung câu hỏi.`, `Question ${i + 1} has no question text.`));
    }
    if (filled < 2) {
      errors.push(tx(`Câu hỏi ${i + 1} cần ít nhất 2 lựa chọn.`, `Question ${i + 1} needs at least 2 options.`));
    }
    if (!q.options[q.correctIndex]?.trim()) {
      errors.push(tx(`Câu hỏi ${i + 1} chưa chọn đáp án đúng (lựa chọn được chọn đang trống).`, `Question ${i + 1} has no valid correct answer selected.`));
    }
  });
  return errors;
}

function buildSave(): EcStorySave {
  return {
    titleVi: form.titleVi.trim(), titleEn: form.titleEn.trim() || undefined,
    stage: form.stage, level: form.level.trim() || undefined,
    summaryVi: form.summaryVi.trim() || undefined,
    summaryEn: form.summaryEn.trim() || undefined,
    coverIcon: form.coverIcon.trim() || undefined,
    estimatedMinutes: form.estimatedMinutes ?? undefined,
    xpReward: form.xpReward ?? 0, spiritStoneReward: form.spiritStoneReward ?? 0,
    sortOrder: form.sortOrder ?? 0, isPublished: form.isPublished,
    script: form.script.filter((b) => b.textEn.trim()).map((b) => ({
      role: b.role.trim() || 'Narrator', textEn: b.textEn.trim(),
      textVi: b.textVi?.trim() || undefined,
      ttsText: b.ttsText?.trim() || b.textEn.trim(),
      voicePitch: b.voicePitch ?? 1, voiceRate: b.voiceRate ?? 1,
    })),
    vocabulary: form.vocabulary.filter((v) => v.word.trim()).map((v) => ({
      word: v.word.trim(), phonetic: v.phonetic?.trim() || undefined,
      meaningVi: v.meaningVi?.trim() || undefined,
      exampleEn: v.exampleEn?.trim() || undefined,
    })),
    questions: form.questions.map((q): EcStoryQuestion => {
      const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
      return {
        questionVi: q.questionVi.trim() || undefined,
        questionEn: q.questionEn.trim() || undefined,
        options: kept.map((x) => x.o),
        correctIndex: Math.max(0, kept.findIndex((x) => x.i === q.correctIndex)),
      };
    }),
  };
}

/** Dựng body PUT từ chi tiết admin (dùng cho bật/tắt xuất bản nhanh). */
function toSave(d: EcStoryAdmin, isPublished: boolean): EcStorySave {
  return {
    titleVi: d.titleVi ?? '', titleEn: d.titleEn, stage: d.stage ?? 1, level: d.level,
    summaryVi: d.summaryVi, summaryEn: d.summaryEn, coverIcon: d.coverIcon,
    estimatedMinutes: d.estimatedMinutes, xpReward: d.xpReward,
    spiritStoneReward: d.spiritStoneReward, sortOrder: d.sortOrder, isPublished,
    script: (d.script ?? []).map((b) => ({
      role: b.role, textEn: b.textEn, textVi: b.textVi,
      ttsText: b.ttsText || b.textEn, voicePitch: b.voicePitch ?? 1, voiceRate: b.voiceRate ?? 1,
    })),
    vocabulary: d.vocabulary ?? [],
    questions: d.questions ?? [],
  };
}

async function save() {
  formErrors.value = validate();
  if (formErrors.value.length) {
    message.warning(formErrors.value[0]);
    return;
  }
  saving.value = true;
  try {
    if (editingId.value) await api.updateStory(editingId.value, buildSave());
    else await api.createStory(buildSave());
    message.success(t('saved'));
    stopSpeaking();
    drawerOpen.value = false;
    await load();
  } catch (e) {
    message.error(ecErrorMessage(e, tx('Không lưu được truyện', 'Failed to save story')));
  } finally { saving.value = false; }
}

/* ---------- preview + TTS ---------- */
/** Bong bóng đổi phía theo vai (vai đầu tiên bên trái) như màn hình học viên. */
const previewBubbles = computed(() => {
  const roles: string[] = [];
  return form.script
    .filter((b) => b.textEn.trim() || b.textVi?.trim())
    .map((b, index) => {
      const role = b.role.trim() || 'Narrator';
      if (!roles.includes(role)) roles.push(role);
      return { ...b, role, index, right: roles.indexOf(role) % 2 === 1 };
    });
});
const speakingIndex = ref(-1);
const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

function speakBubble(b: EcStoryBubble, index: number, onDone?: () => void) {
  if (!ttsSupported) {
    message.warning(tx('Trình duyệt này không hỗ trợ đọc thử (speechSynthesis).', 'This browser does not support speech synthesis.'));
    onDone?.();
    return;
  }
  const text = b.ttsText?.trim() || b.textEn.trim();
  if (!text) { onDone?.(); return; }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-US';
  utter.pitch = Math.min(2, Math.max(0, b.voicePitch ?? 1));
  utter.rate = Math.min(2, Math.max(0.5, b.voiceRate ?? 1));
  const voice = window.speechSynthesis.getVoices()
    .find((v) => v.lang.toLowerCase().startsWith('en'));
  if (voice) utter.voice = voice;
  speakingIndex.value = index;
  utter.onend = () => { if (speakingIndex.value === index) speakingIndex.value = -1; onDone?.(); };
  utter.onerror = utter.onend;
  window.speechSynthesis.speak(utter);
}
function speakOne(b: EcStoryBubble, index: number) {
  stopSpeaking();
  speakBubble(b, index);
}
function speakAll() {
  stopSpeaking();
  const lines = previewBubbles.value;
  const next = (i: number) => {
    if (i >= lines.length) return;
    speakBubble(lines[i]!, lines[i]!.index, () => next(i + 1));
  };
  next(0);
}
function stopSpeaking() {
  if (ttsSupported) window.speechSynthesis.cancel();
  speakingIndex.value = -1;
}
onBeforeUnmount(stopSpeaking);
</script>
<template>
  <div>
    <Row :gutter="16" style="margin-bottom: 16px">
      <Col v-for="s in stats" :key="s.title" :xs="12" :md="6">
        <Statistic :title="s.title" :value="s.value" />
      </Col>
    </Row>

    <Space wrap style="margin-bottom: 12px">
      <Select v-model:value="stageFilter" allow-clear style="width: 200px"
        :placeholder="tx('Tất cả học đoạn', 'All stages')" @change="load">
        <Select.Option v-for="s in [1, 2, 3, 4]" :key="s" :value="s">
          {{ s }} · {{ stageLabel(s) }}
        </Select.Option>
      </Select>
      <Input v-model:value="search" allow-clear style="width: 280px"
        :placeholder="tx('Tìm theo tên truyện / level…', 'Search title / level…')" />
      <Button @click="load">{{ t('refresh') }}</Button>
      <Button type="primary" @click="openCreate">
        {{ tx('Thêm truyện mới', 'New story') }}
      </Button>
    </Space>

    <Alert v-if="loadError" type="error" show-icon :message="loadError" style="margin-bottom: 12px">
      <template #action>
        <Button size="small" @click="load">{{ t('retry') }}</Button>
      </template>
    </Alert>

    <Spin :spinning="loading">
      <Empty v-if="!loading && !loadError && !filtered.length"
        :description="tx('Chưa có truyện nào. Bấm “Thêm truyện mới” để soạn truyện nghe đầu tiên.', 'No stories yet. Create the first listening story.')" />
      <Table v-else :columns="columns" :data-source="filtered" row-key="id"
        :pagination="{ pageSize: 10, showTotal: (total: number) => `${t('total')}: ${total}` }"
        :scroll="{ x: 1180 }">
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'title'">
            <div style="display: flex; gap: 10px; align-items: flex-start">
              <span style="font-size: 26px; line-height: 1.2">{{ record.coverIcon || '📖' }}</span>
              <div>
                <div style="font-weight: 600">
                  {{ record.titleVi || record.titleEn || '—' }}
                  <Badge v-if="record.isDailyToday" status="processing"
                    :text="tx('Nghe hôm nay', 'Daily today')" style="margin-left: 6px" />
                </div>
                <div v-if="record.titleEn" style="color: #888">{{ record.titleEn }}</div>
                <div v-if="record.estimatedMinutes" style="color: #888; font-size: 12px">
                  ⏱ {{ record.estimatedMinutes }} {{ tx('phút', 'min') }}
                </div>
              </div>
            </div>
          </template>
          <template v-else-if="column.key === 'stage'">
            <Tag :color="STAGE_COLORS[record.stage]">{{ record.stage }} · {{ stageLabel(record.stage) }}</Tag>
          </template>
          <template v-else-if="column.key === 'counts'">
            💬 {{ record.bubbleCount ?? '—' }} · ❓ {{ record.questionCount ?? '—' }}
          </template>
          <template v-else-if="column.key === 'rewards'">
            ⭐ {{ record.xpReward ?? 0 }} XP · 💎 {{ record.spiritStoneReward ?? 0 }}
          </template>
          <template v-else-if="column.key === 'published'">
            <Space>
              <Switch :checked="!!record.isPublished" :loading="togglingId === record.id"
                @change="(checked: any) => togglePublish(record as EcStory, !!checked)" />
              <Tag :color="record.isPublished ? 'green' : 'default'">
                {{ record.isPublished ? tx('Đã xuất bản', 'Published') : tx('Bản nháp', 'Draft') }}
              </Tag>
            </Space>
          </template>
          <template v-else-if="column.key === 'actions'">
            <Space>
              <Button size="small" @click="openEdit(record as EcStory)">{{ t('edit') }}</Button>
              <Popconfirm
                :title="tx(`Xóa truyện “${record.titleVi || record.titleEn}”? Học viên sẽ không còn thấy truyện này.`, 'Delete this story?')"
                :ok-text="t('delete')" :cancel-text="t('cancel')" ok-type="danger"
                @confirm="removeStory(record as EcStory)">
                <Button size="small" danger :loading="deletingId === record.id">{{ t('delete') }}</Button>
              </Popconfirm>
            </Space>
          </template>
        </template>
      </Table>
    </Spin>

    <!-- ---------- Trình soạn truyện ---------- -->
    <Drawer v-model:open="drawerOpen" width="min(1180px, 96vw)" :destroy-on-close="true"
      :title="editingId ? tx('Sửa truyện & nghe', 'Edit story') : tx('Thêm truyện & nghe mới', 'New listening story')"
      @close="stopSpeaking">
      <Spin :spinning="editorLoading">
        <Alert v-if="formErrors.length" type="error" show-icon style="margin-bottom: 16px"
          :message="tx('Kiểm tra lại nội dung truyện:', 'Please fix the following:')">
          <template #description>
            <ul style="margin: 0; padding-left: 18px">
              <li v-for="err in formErrors" :key="err">{{ err }}</li>
            </ul>
          </template>
        </Alert>

        <Row :gutter="24">
          <!-- Cột soạn -->
          <Col :xs="24" :lg="14">
            <Form layout="vertical">
              <Row :gutter="12">
                <Col :span="12">
                  <FormItem :label="tx('Tiêu đề tiếng Việt *', 'Vietnamese title *')">
                    <Input v-model:value="form.titleVi"
                      :placeholder="tx('Ví dụ: Buổi sáng ở công viên', 'e.g. A morning in the park')" />
                  </FormItem>
                </Col>
                <Col :span="12">
                  <FormItem :label="tx('Tiêu đề tiếng Anh', 'English title')">
                    <Input v-model:value="form.titleEn" placeholder="A Morning in the Park" />
                  </FormItem>
                </Col>
                <Col :span="8">
                  <FormItem :label="tx('Học đoạn *', 'Stage *')">
                    <Select v-model:value="form.stage" style="width: 100%">
                      <Select.Option v-for="s in [1, 2, 3, 4]" :key="s" :value="s">
                        {{ s }} · {{ stageLabel(s) }}
                      </Select.Option>
                    </Select>
                  </FormItem>
                </Col>
                <Col :span="8">
                  <FormItem label="Level (CEFR)">
                    <AutoComplete v-model:value="form.level" :options="LEVEL_SUGGESTIONS"
                      placeholder="A1" style="width: 100%" />
                  </FormItem>
                </Col>
                <Col :span="8">
                  <FormItem :label="tx('Biểu tượng bìa', 'Cover icon')">
                    <Input v-model:value="form.coverIcon" style="width: 100%" />
                    <Space wrap style="margin-top: 6px">
                      <Button v-for="icon in COVER_ICONS" :key="icon" size="small"
                        :type="form.coverIcon === icon ? 'primary' : 'default'"
                        @click="form.coverIcon = icon">{{ icon }}</Button>
                    </Space>
                  </FormItem>
                </Col>
                <Col :span="12">
                  <FormItem :label="tx('Tóm tắt tiếng Việt', 'Vietnamese summary')">
                    <Textarea v-model:value="form.summaryVi" :rows="2" />
                  </FormItem>
                </Col>
                <Col :span="12">
                  <FormItem :label="tx('Tóm tắt tiếng Anh', 'English summary')">
                    <Textarea v-model:value="form.summaryEn" :rows="2" />
                  </FormItem>
                </Col>
                <Col :span="6">
                  <FormItem :label="tx('Thời lượng (phút)', 'Minutes')">
                    <InputNumber v-model:value="form.estimatedMinutes" :min="1" :max="60" style="width: 100%" />
                  </FormItem>
                </Col>
                <Col :span="6">
                  <FormItem :label="tx('Thưởng XP', 'XP reward')">
                    <InputNumber v-model:value="form.xpReward" :min="0" style="width: 100%" />
                  </FormItem>
                </Col>
                <Col :span="6">
                  <FormItem :label="tx('Thưởng linh thạch', 'Spirit stones')">
                    <InputNumber v-model:value="form.spiritStoneReward" :min="0" style="width: 100%" />
                  </FormItem>
                </Col>
                <Col :span="6">
                  <FormItem :label="tx('Thứ tự hiển thị', 'Sort order')">
                    <InputNumber v-model:value="form.sortOrder" style="width: 100%" />
                  </FormItem>
                </Col>
                <Col :span="24">
                  <FormItem :label="tx('Xuất bản cho học viên', 'Publish to students')">
                    <Switch v-model:checked="form.isPublished" />
                    <span style="margin-left: 8px; color: #888">
                      {{ form.isPublished
                        ? tx('Học viên thấy và nghe được truyện này.', 'Students can see and listen to this story.')
                        : tx('Đang là bản nháp, học viên chưa thấy.', 'Draft — hidden from students.') }}
                    </span>
                  </FormItem>
                </Col>
              </Row>
            </Form>

            <Divider orientation="left">
              {{ tx('Kịch bản bong bóng thoại', 'Dialogue script') }} ({{ form.script.length }})
            </Divider>
            <Space wrap style="margin-bottom: 10px">
              <Button size="small" @click="form.script.push(blankBubble())">
                + {{ tx('Thêm bong bóng', 'Add bubble') }}
              </Button>
              <Button size="small" @click="insertSample">
                {{ tx('Chèn kịch bản mẫu', 'Insert sample script') }}
              </Button>
            </Space>
            <div v-for="(bubble, i) in form.script" :key="i" class="ec-story-row">
              <div class="ec-story-row-head">
                <strong>#{{ i + 1 }}</strong>
                <AutoComplete v-model:value="bubble.role" :options="ROLE_SUGGESTIONS"
                  :placeholder="tx('Vai (Narrator/Mai/Tom…)', 'Role')" style="width: 170px" />
                <Space>
                  <Button size="small" :disabled="i === 0" @click="move(form.script, i, -1)">↑</Button>
                  <Button size="small" :disabled="i === form.script.length - 1"
                    @click="move(form.script, i, 1)">↓</Button>
                  <Button size="small" @click="speakOne(bubble, i)">
                    🔊 {{ tx('Nghe thử', 'Play') }}
                  </Button>
                  <Button size="small" danger @click="form.script.splice(i, 1)">{{ t('delete') }}</Button>
                </Space>
              </div>
              <Input v-model:value="bubble.textEn" style="margin-bottom: 6px"
                :placeholder="tx('Câu tiếng Anh * (học viên nghe/đọc)', 'English line *')" />
              <Input v-model:value="bubble.textVi" style="margin-bottom: 6px"
                :placeholder="tx('Nghĩa tiếng Việt', 'Vietnamese meaning')" />
              <Row :gutter="8">
                <Col :span="12">
                  <Input v-model:value="bubble.ttsText"
                    :placeholder="tx('Văn bản đọc TTS (trống = câu tiếng Anh)', 'TTS text (empty = English line)')" />
                </Col>
                <Col :span="6">
                  <span class="ec-story-mini-label">{{ tx('Cao độ giọng', 'Pitch') }}</span>
                  <InputNumber v-model:value="bubble.voicePitch" :min="0.5" :max="2" :step="0.1"
                    style="width: 100%" />
                </Col>
                <Col :span="6">
                  <span class="ec-story-mini-label">{{ tx('Tốc độ đọc', 'Rate') }}</span>
                  <InputNumber v-model:value="bubble.voiceRate" :min="0.5" :max="1.5" :step="0.05"
                    style="width: 100%" />
                </Col>
              </Row>
            </div>
            <Empty v-if="!form.script.length" :image="false"
              :description="tx('Chưa có bong bóng nào — thêm bong bóng hoặc chèn kịch bản mẫu.', 'No bubbles yet.')" />

            <Divider orientation="left">
              {{ tx('Từ vựng trong truyện', 'Story vocabulary') }} ({{ form.vocabulary.length }})
            </Divider>
            <Button size="small" style="margin-bottom: 10px"
              @click="form.vocabulary.push(blankVocab())">
              + {{ tx('Thêm từ vựng', 'Add word') }}
            </Button>
            <div v-for="(vocab, i) in form.vocabulary" :key="i" class="ec-story-row">
              <Row :gutter="8">
                <Col :span="6">
                  <Input v-model:value="vocab.word" :placeholder="tx('Từ *', 'Word *')" />
                </Col>
                <Col :span="5">
                  <Input v-model:value="vocab.phonetic" placeholder="/pɑːk/" />
                </Col>
                <Col :span="7">
                  <Input v-model:value="vocab.meaningVi" :placeholder="tx('Nghĩa tiếng Việt', 'Meaning (VI)')" />
                </Col>
                <Col :span="6">
                  <Space>
                    <Button size="small" :disabled="i === 0" @click="move(form.vocabulary, i, -1)">↑</Button>
                    <Button size="small" :disabled="i === form.vocabulary.length - 1"
                      @click="move(form.vocabulary, i, 1)">↓</Button>
                    <Button size="small" danger @click="form.vocabulary.splice(i, 1)">{{ t('delete') }}</Button>
                  </Space>
                </Col>
                <Col :span="24" style="margin-top: 6px">
                  <Input v-model:value="vocab.exampleEn"
                    :placeholder="tx('Câu ví dụ tiếng Anh', 'Example sentence')" />
                </Col>
              </Row>
            </div>

            <Divider orientation="left">
              {{ tx('Câu hỏi hiểu bài', 'Comprehension questions') }} ({{ form.questions.length }})
            </Divider>
            <Button size="small" style="margin-bottom: 10px"
              @click="form.questions.push(blankQuestion())">
              + {{ tx('Thêm câu hỏi', 'Add question') }}
            </Button>
            <div v-for="(question, qi) in form.questions" :key="qi" class="ec-story-row">
              <div class="ec-story-row-head">
                <strong>{{ tx('Câu', 'Q') }} {{ qi + 1 }}</strong>
                <Space>
                  <Button size="small" :disabled="qi === 0" @click="move(form.questions, qi, -1)">↑</Button>
                  <Button size="small" :disabled="qi === form.questions.length - 1"
                    @click="move(form.questions, qi, 1)">↓</Button>
                  <Button size="small" danger @click="form.questions.splice(qi, 1)">{{ t('delete') }}</Button>
                </Space>
              </div>
              <Input v-model:value="question.questionVi" style="margin-bottom: 6px"
                :placeholder="tx('Câu hỏi tiếng Việt', 'Question (VI)')" />
              <Input v-model:value="question.questionEn" style="margin-bottom: 8px"
                :placeholder="tx('Câu hỏi tiếng Anh', 'Question (EN)')" />
              <Radio.Group v-model:value="question.correctIndex" style="width: 100%">
                <Row :gutter="[8, 8]">
                  <Col v-for="(_, oi) in question.options" :key="oi" :span="12">
                    <div style="display: flex; align-items: center; gap: 6px">
                      <Radio :value="oi" />
                      <Input v-model:value="question.options[oi]"
                        :placeholder="`${tx('Lựa chọn', 'Option')} ${'ABCD'[oi]}${oi === question.correctIndex ? tx(' (đáp án đúng)', ' (correct)') : ''}`" />
                    </div>
                  </Col>
                </Row>
              </Radio.Group>
              <div style="color: #888; font-size: 12px; margin-top: 6px">
                {{ tx('Tích tròn trước lựa chọn là đáp án đúng.', 'Select the radio next to the correct option.') }}
              </div>
            </div>
          </Col>

          <!-- Cột preview như học viên -->
          <Col :xs="24" :lg="10">
            <div class="ec-story-preview">
              <div class="ec-story-preview-head">
                <span style="font-size: 30px">{{ form.coverIcon || '📖' }}</span>
                <div>
                  <div style="font-weight: 700; font-size: 16px">
                    {{ form.titleVi || tx('(Chưa có tiêu đề)', '(No title yet)') }}
                  </div>
                  <div style="color: #888; font-size: 12px">
                    {{ stageLabel(form.stage) }}<span v-if="form.level"> · {{ form.level }}</span>
                    · ⭐ {{ form.xpReward ?? 0 }} XP · 💎 {{ form.spiritStoneReward ?? 0 }}
                  </div>
                </div>
              </div>
              <p v-if="form.summaryVi" style="color: #555">{{ form.summaryVi }}</p>
              <Space wrap style="margin-bottom: 12px">
                <Button size="small" type="primary" :disabled="!previewBubbles.length" @click="speakAll">
                  ▶ {{ tx('Nghe toàn bộ truyện', 'Play whole story') }}
                </Button>
                <Button size="small" @click="stopSpeaking">⏹ {{ tx('Dừng', 'Stop') }}</Button>
              </Space>
              <Alert v-if="!ttsSupported" type="warning" show-icon style="margin-bottom: 12px"
                :message="tx('Trình duyệt không hỗ trợ đọc thử TTS.', 'TTS preview is not supported in this browser.')" />
              <Empty v-if="!previewBubbles.length" :image="false"
                :description="tx('Soạn bong bóng thoại để xem trước như học viên.', 'Add dialogue bubbles to preview.')" />
              <div v-for="bubble in previewBubbles" :key="bubble.index"
                class="ec-story-bubble-wrap" :class="{ right: bubble.right }">
                <div class="ec-story-bubble" :class="{ speaking: speakingIndex === bubble.index }">
                  <div class="ec-story-bubble-role">{{ bubble.role }}</div>
                  <div>{{ bubble.textEn }}</div>
                  <div v-if="bubble.textVi" class="ec-story-bubble-vi">{{ bubble.textVi }}</div>
                </div>
                <Button size="small" type="text" @click="speakOne(form.script[bubble.index]!, bubble.index)">
                  🔊
                </Button>
              </div>
              <template v-if="form.vocabulary.some((v) => v.word.trim())">
                <Divider orientation="left">{{ tx('Từ vựng', 'Vocabulary') }}</Divider>
                <Space wrap>
                  <Tag v-for="(vocab, i) in form.vocabulary.filter((v) => v.word.trim())" :key="i" color="blue">
                    {{ vocab.word }}<span v-if="vocab.meaningVi"> — {{ vocab.meaningVi }}</span>
                  </Tag>
                </Space>
              </template>
            </div>
          </Col>
        </Row>
      </Spin>
      <template #footer>
        <Space>
          <Button @click="stopSpeaking(); drawerOpen = false">{{ t('cancel') }}</Button>
          <Button type="primary" :loading="saving" @click="save">
            {{ editingId ? tx('Lưu thay đổi', 'Save changes') : tx('Tạo truyện', 'Create story') }}
          </Button>
        </Space>
      </template>
    </Drawer>
  </div>
</template>

<style scoped>
.ec-story-row {
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 10px;
}
.ec-story-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.ec-story-mini-label {
  display: block;
  font-size: 12px;
  color: #888;
  margin-bottom: 2px;
}
.ec-story-preview {
  position: sticky;
  top: 0;
  border: 1px solid #f0f0f0;
  border-radius: 12px;
  padding: 16px;
  max-height: calc(100vh - 180px);
  overflow-y: auto;
}
.ec-story-preview-head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 8px;
}
.ec-story-bubble-wrap {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  margin-bottom: 10px;
}
.ec-story-bubble-wrap.right {
  flex-direction: row-reverse;
}
.ec-story-bubble {
  max-width: 82%;
  background: #f5f5f5;
  border-radius: 16px 16px 16px 4px;
  padding: 8px 12px;
}
.ec-story-bubble-wrap.right .ec-story-bubble {
  background: #e6f4ff;
  border-radius: 16px 16px 4px 16px;
}
.ec-story-bubble.speaking {
  outline: 2px solid #1677ff;
}
.ec-story-bubble-role {
  font-size: 11px;
  font-weight: 700;
  color: #1677ff;
  margin-bottom: 2px;
}
.ec-story-bubble-vi {
  color: #888;
  font-size: 12px;
  margin-top: 2px;
}
</style>
