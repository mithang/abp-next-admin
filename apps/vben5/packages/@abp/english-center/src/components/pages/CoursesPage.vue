<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ref } from 'vue';
import { Button, Card, Modal, Spin, TabPane, Tabs, Textarea, message } from 'ant-design-vue';
import { ecErrorMessage, useEnglishCenterApi } from '../../api';
import { useEcI18n } from '../../locales';
import { QUESTION_TYPES, type EcRecord } from '../../types';
import EcDataView from '../EcDataView.vue';
import EcResourcePage from '../EcResourcePage.vue';
import ContentReviewTab from './ContentReviewTab.vue';
import { col, fld, opts } from './shared';
import StoriesTab from './StoriesTab.vue';

const { t, isEn } = useEcI18n(); const api = useEnglishCenterApi();
const tx = (vi: string, en: string) => (isEn.value ? en : vi);
const preview = ref<any>(null); const previewOpen = ref(false); const loading = ref(false);
const bulkOpen = ref(false); const bulkText = ref('[\n  {"type":"VocabularyChoice","content":"Choose the correct word…","options":["a","b"],"correctAnswer":"a"}\n]');
async function showPreview(row: EcRecord) {
  previewOpen.value = true; loading.value = true; preview.value = null;
  try { preview.value = await api.questionPreview(row.id!); }
  catch (e) { message.error(ecErrorMessage(e)); }
  finally { loading.value = false; }
}
async function bulk(reload?: () => void) {
  try {
    const parsed = JSON.parse(bulkText.value);
    await api.bulkQuestions(parsed);
    message.success('Đã nhập câu hỏi / Questions imported'); bulkOpen.value = false; reload?.();
  } catch (e) { message.error(ecErrorMessage(e, 'JSON không hợp lệ')); }
}
const stageOpts = opts(['Intro', 'Beginner', 'Intermediate', 'Advanced']);
</script>
<template>
  <Card :title="t('courses')" :bordered="false">
    <Tabs>
      <TabPane key="courses" tab="Khóa học">
        <EcResourcePage resource="courses" title="Khóa học" permission-feature="Courses"
          :columns="[col('name','Tên khóa','Course'), col('code','Mã','Code'), col('level','CEFR','CEFR',{tag:true}), col('stageName','Học đoạn','Stage'), col('price','Học phí','Price',{money:true}), col('isActive','Hoạt động','Active')]"
          :fields="[fld('name','Tên khóa','Course name',{required:true}), fld('code','Mã khóa','Code'), fld('level','CEFR','CEFR',{type:'select',options:opts(['A1','A2','B1','B2','C1','C2'])}), fld('description','Mô tả','Description',{type:'textarea'}), fld('price','Học phí','Price',{type:'money'}), fld('isActive','Hoạt động','Active',{type:'switch'})]" />
      </TabPane>
      <TabPane key="stages" tab="Học đoạn (4 cấp)">
        <EcResourcePage resource="course-stages" title="Học đoạn" permission-feature="Courses"
          :columns="[col('name','Học đoạn','Stage'), col('courseName','Khóa học','Course'), col('order','Thứ tự','Order'), col('level','CEFR','CEFR',{tag:true})]"
          :fields="[fld('courseId','ID khóa học','Course ID'), fld('name','Tên học đoạn (Nhập môn/Sơ cấp/Nâng cao/Cao cấp)','Stage name',{required:true}), fld('code','Mã','Code'), fld('order','Thứ tự','Order',{type:'number'}), fld('level','CEFR','CEFR')]" />
      </TabPane>
      <TabPane key="units" tab="Unit">
        <EcResourcePage resource="units" title="Unit" permission-feature="Courses"
          :columns="[col('name','Unit','Unit'), col('stageName','Học đoạn','Stage'), col('courseName','Khóa học','Course'), col('order','Thứ tự','Order')]"
          :fields="[fld('courseStageId','ID học đoạn','Stage ID'), fld('courseId','ID khóa học','Course ID'), fld('name','Tên unit','Unit name',{required:true}), fld('order','Thứ tự','Order',{type:'number'}), fld('description','Mô tả','Description',{type:'textarea'})]" />
      </TabPane>
      <TabPane key="chapters" tab="Chương">
        <EcResourcePage resource="chapters" title="Chương" permission-feature="Courses"
          :columns="[col('name','Chương','Chapter'), col('title','Tiêu đề','Title'), col('unitName','Unit','Unit'), col('order','Thứ tự','Order'), col('questionCount','Số câu hỏi','Questions')]"
          :fields="[fld('unitId','ID unit','Unit ID'), fld('name','Tên chương','Chapter name',{required:true}), fld('title','Tiêu đề','Title'), fld('order','Thứ tự','Order',{type:'number'}), fld('description','Mô tả','Description',{type:'textarea'})]" />
      </TabPane>
      <TabPane key="questions" tab="Ngân hàng câu hỏi (10 loại)">
        <EcResourcePage resource="questions" title="Câu hỏi" permission-feature="Questions"
          :columns="[col('content','Nội dung','Content'), col('type','Loại câu hỏi','Type',{tag:true}), col('skill','Kỹ năng','Skill',{tag:true}), col('chapterName','Chương','Chapter'), col('difficulty','Độ khó','Difficulty'), col('correctAnswer','Đáp án đúng','Correct answer')]"
          :fields="[fld('chapterId','ID chương','Chapter ID'), fld('unitId','ID unit','Unit ID'), fld('type','Loại câu hỏi','Question type',{type:'select',options:opts([...QUESTION_TYPES])}), fld('skill','Kỹ năng','Skill',{type:'select',options:opts(['Vocabulary','Grammar','Listening','Reading','Speaking','Writing'])}), fld('content','Nội dung / Đề bài','Content',{type:'textarea',required:true}), fld('options','Lựa chọn (JSON)','Options (JSON)',{type:'json'}), fld('correctAnswer','Đáp án đúng','Correct answer'), fld('explanation','Giải thích','Explanation',{type:'textarea'}), fld('difficulty','Độ khó (1-5)','Difficulty',{type:'number'}), fld('audioUrl','URL audio (nghe hiểu)','Audio URL'), fld('imageUrl','URL hình ảnh','Image URL')]">
          <template #toolbar="{ reload }">
            <Button v-access:code="['EnglishCenter.Questions.Create']" @click="bulkOpen = true; (bulk as any).reload = reload">
              Nhập hàng loạt (bulk)
            </Button>
          </template>
          <template #row-actions="{ record }">
            <Button size="small" @click="showPreview(record)">Xem trước</Button>
          </template>
        </EcResourcePage>
      </TabPane>
      <!-- B16: tổng quan nội dung + hàng đợi duyệt + import Excel/CSV, cùng mảng ngân hàng câu hỏi. -->
      <TabPane key="content-review" :tab="tx('Nội dung & duyệt', 'Content & review')">
        <ContentReviewTab />
      </TabPane>
      <!-- B12: truyện & nghe tương tác, cùng mảng nội dung học, không thêm menu/route. -->
      <TabPane key="stories" :tab="tx('Truyện & nghe', 'Stories & listening')">
        <StoriesTab />
      </TabPane>
    </Tabs>
    <Modal v-model:open="previewOpen" title="Xem trước câu hỏi / Question preview" width="800px" :footer="null">
      <Spin :spinning="loading"><EcDataView :data="preview" /></Spin>
    </Modal>
    <Modal v-model:open="bulkOpen" title="Nhập câu hỏi hàng loạt (JSON)" width="800px"
      :ok-text="t('save')" :cancel-text="t('cancel')" @ok="bulk((bulk as any).reload)">
      <p>Mảng JSON câu hỏi (type thuộc 10 loại, content, options, correctAnswer, chapterId…).</p>
      <Textarea v-model:value="bulkText" :rows="14" />
    </Modal>
    <span style="display:none">{{ stageOpts.length }}</span>
  </Card>
</template>
