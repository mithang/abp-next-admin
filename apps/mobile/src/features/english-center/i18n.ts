import { useTranslation } from 'react-i18next';

/** i18n cục bộ English Center: vi mặc định (app mặc định vi), en khi app chuyển tiếng Anh. */
const vi = {
  hub: 'Trung tâm tiếng Anh', hubDesc: 'Điểm danh, lịch dạy, lead tuyển sinh, báo cáo nhanh',
  attendance: 'Điểm danh 1 chạm', schedule: 'Lịch dạy', leads: 'Lead tuyển sinh', reports: 'Báo cáo nhanh',
  loading: 'Đang tải…', empty: 'Chưa có dữ liệu', retry: 'Thử lại', save: 'Lưu điểm danh',
  saved: 'Đã lưu', selectSession: 'Chọn buổi học', present: 'Có mặt', absent: 'Vắng',
  late: 'Đi muộn', excused: 'Có phép', nextStage: 'Chuyển giai đoạn tiếp', createLead: 'Thêm lead',
  fullName: 'Họ tên', phone: 'Điện thoại', overview: 'Tổng quan', atRisk: 'Nguy cơ nghỉ học',
  error: 'Không tải được dữ liệu',
} as const;
const en: Record<keyof typeof vi, string> = {
  hub: 'English Center', hubDesc: 'Attendance, teaching schedule, admissions leads, quick reports',
  attendance: 'One-tap attendance', schedule: 'Teaching schedule', leads: 'Admissions leads', reports: 'Quick reports',
  loading: 'Loading…', empty: 'No data yet', retry: 'Retry', save: 'Save attendance',
  saved: 'Saved', selectSession: 'Select a session', present: 'Present', absent: 'Absent',
  late: 'Late', excused: 'Excused', nextStage: 'Move to next stage', createLead: 'Add lead',
  fullName: 'Full name', phone: 'Phone', overview: 'Overview', atRisk: 'At risk of dropping out',
  error: 'Failed to load data',
};
export type EcKey = keyof typeof vi;
export function useEcT() {
  const { i18n } = useTranslation();
  const isEn = (i18n.language ?? 'vi').toLowerCase().startsWith('en');
  return (k: EcKey) => (isEn ? en[k] : vi[k]);
}
