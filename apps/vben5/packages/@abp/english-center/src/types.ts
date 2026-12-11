/* eslint-disable @typescript-eslint/no-explicit-any */
/** DTO English Center — khớp CONTRACT /api/english-center (camelCase, ABP paged). */
export type EcRecord = Record<string, any> & { id?: string };
export interface EcPaged<T = EcRecord> { totalCount: number; items: T[] }
export type EcLabel = string | { vi: string; en: string };
export interface EcColumn { key: string; label: EcLabel; width?: number; money?: boolean; date?: boolean; tag?: boolean }
export interface EcField {
  key: string; label: EcLabel;
  type?: 'text' | 'textarea' | 'number' | 'money' | 'select' | 'switch' | 'date' | 'datetime' | 'json' | 'password';
  options?: { label: EcLabel; value: string | number | boolean }[];
  required?: boolean; placeholder?: string; span?: number;
}
export const QUESTION_TYPES = [
  'WordMeaningMatch','VocabularyChoice','MeaningChoice','DialogueCompletion',
  'Comprehension','GrammarTense','SentenceBuilder','Listening',
  'SituationResponse','InteractiveStory',
] as const;
export const LEAD_STAGES = ['New','Contacted','Appointment','Tested','Trial','Enrolled','Lost'] as const;
export const ATTENDANCE_STATUSES = ['Present','Absent','Late','Excused'] as const;
