/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiPath, apiRequest } from '../../lib/api-client';

/** API English Center mobile admin — đúng CONTRACT /api/english-center. */
export type EcRecord = Record<string, any> & { id?: string };
export interface EcPaged { totalCount: number; items: EcRecord[] }
const BASE = '/api/english-center';
export function normalizePaged(res: any): EcPaged {
  if (Array.isArray(res)) return { totalCount: res.length, items: res };
  if (res?.items) return res;
  return { totalCount: 0, items: [] };
}
export const ecList = async (resource: string, params?: Record<string, any>): Promise<EcPaged> =>
  normalizePaged(await apiRequest(apiPath(BASE, ...resource.split('/')), {
    method: 'GET', params: { skipCount: 0, maxResultCount: 50, ...params },
  }));
export const ecGet = (path: string, params?: Record<string, any>) =>
  apiRequest<any>(apiPath(BASE, ...path.split('/')), { method: 'GET', params });
export const ecPost = (path: string, body?: any) =>
  apiRequest<any>(apiPath(BASE, ...path.split('/')), { method: 'POST', body });
export const dashboardAdmin = () => ecGet('dashboard/admin');
export const weekSchedule = () => ecGet('schedule/week');
export const moveLeadStage = (id: string, stage: string) =>
  ecPost(`leads/${id}/move-stage`, { stage, status: stage, newStage: stage, pipelineStage: stage });
export const createLead = (body: EcRecord) => ecPost('leads', body);
export const attendanceOfSession = async (sessionId: string) =>
  normalizePaged(await ecGet('attendance', { sessionId, maxResultCount: 200 }));
export const markAttendance = (sessionId: string, items: EcRecord[]) =>
  ecPost('attendance/mark', { sessionId, items: items.map((i) => ({ ...i, attendanceStatus: i.status })) });
export const reportsOverview = () => ecGet('reports/overview');
export const reportsAtRisk = () => ecGet('reports/at-risk');
export const LEAD_STAGES = ['New', 'Contacted', 'Appointment', 'Tested', 'Trial', 'Enrolled', 'Lost'];
export const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Excused'] as const;
export function displayValue(v: any): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Có' : 'Không';
  if (typeof v === 'object') return v.name ?? v.displayName ?? v.title ?? JSON.stringify(v);
  return String(v);
}
export function formatDateTime(v: any): string {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString('vi-VN');
}
