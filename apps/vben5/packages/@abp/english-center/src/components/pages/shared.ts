import type { EcColumn, EcField } from '../../types';
export const L = (vi: string, en: string) => ({ vi, en });
export const col = (key: string, vi: string, en: string, extra: Partial<EcColumn> = {}): EcColumn =>
  ({ key, label: L(vi, en), ...extra });
export const fld = (key: string, vi: string, en: string, extra: Partial<EcField> = {}): EcField =>
  ({ key, label: L(vi, en), ...extra });
export const opts = (values: string[]) => values.map((v) => ({ label: v, value: v }));
export const nameCols = [col('name', 'Tên', 'Name'), col('code', 'Mã', 'Code'), col('isActive', 'Đang hoạt động', 'Active')];
