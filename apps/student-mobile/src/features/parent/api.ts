import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { ReportPeriod } from './periodic-report';

/** GET parent/reports/periodic?period=week|month[&studentId] → {items:[...]} (B7). */
export const getParentPeriodicReports = (period: ReportPeriod, studentId?: string) =>
  apiRequest<unknown>(ecPath('parent/reports/periodic'), {
    params: { period, studentId },
  });
