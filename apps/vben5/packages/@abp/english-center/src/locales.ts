import type { EcLabel } from './types';
import { computed } from 'vue';
import { useI18n } from '@vben/locales';

/** i18n cục bộ của package: vi mặc định, en khi UI chuyển tiếng Anh. */
const vi = {
  dashboard: 'Tổng quan trung tâm', crm: 'CRM tuyển sinh', students: 'Học viên / Phụ huynh / Giáo viên',
  organization: 'Cơ sở / Phòng / Ca / Kỳ học', courses: 'Khóa học & Ngân hàng câu hỏi',
  classes: 'Lớp học & Lịch học', attendance: 'Điểm danh', finance: 'Học phí / Công nợ / Thanh toán',
  payroll: 'Lương giáo viên', memberships: 'Hội viên', gamification: 'Vận hành Gamification',
  reports: 'Báo cáo vận hành', renewals: 'Tái đăng ký / Gia hạn', reconciliation: 'Đối soát VietQR', studentRequests: 'Hoàn phí / Bảo lưu / Chuyển lớp', settings: 'Cấu hình AI / Zalo / Thanh toán', goLive: 'Sẵn sàng go-live',
  create: 'Thêm mới', edit: 'Sửa', delete: 'Xóa', save: 'Lưu', cancel: 'Hủy', search: 'Tìm kiếm…',
  actions: 'Thao tác', empty: 'Chưa có dữ liệu', retry: 'Thử lại', loading: 'Đang tải…',
  saved: 'Đã lưu thành công', deleted: 'Đã xóa', confirmDelete: 'Xóa bản ghi này?',
  error: 'Không tải được dữ liệu', total: 'Tổng số', refresh: 'Làm mới',
} as const;
const en: Record<keyof typeof vi, string> = {
  dashboard: 'Center dashboard', crm: 'Admissions CRM', students: 'Students / Parents / Teachers',
  organization: 'Branches / Rooms / Shifts / Terms', courses: 'Courses & Question bank',
  classes: 'Classes & Schedule', attendance: 'Attendance', finance: 'Tuition / Debt / Payments',
  payroll: 'Teacher payroll', memberships: 'Memberships', gamification: 'Gamification operations',
  reports: 'Operations reports', renewals: 'Renewals / Re-enrollment', reconciliation: 'VietQR reconciliation', studentRequests: 'Refunds / Reserves / Class transfers', settings: 'AI / Zalo / Payment settings', goLive: 'Go-live readiness',
  create: 'Create', edit: 'Edit', delete: 'Delete', save: 'Save', cancel: 'Cancel', search: 'Search…',
  actions: 'Actions', empty: 'No data yet', retry: 'Retry', loading: 'Loading…',
  saved: 'Saved successfully', deleted: 'Deleted', confirmDelete: 'Delete this record?',
  error: 'Failed to load data', total: 'Total', refresh: 'Refresh',
};
export type EcMessageKey = keyof typeof vi;
export function useEcI18n() {
  const { locale } = useI18n();
  const isEn = computed(() => String(locale.value).toLowerCase().startsWith('en'));
  const t = (k: EcMessageKey) => (isEn.value ? en[k] : vi[k]);
  const label = (l: EcLabel) => (typeof l === 'string' ? l : isEn.value ? l.en : l.vi);
  const L = (viText: string, enText: string): EcLabel => ({ vi: viText, en: enText });
  return { t, label, L, isEn };
}
export const ecLocales = { vi, en };
