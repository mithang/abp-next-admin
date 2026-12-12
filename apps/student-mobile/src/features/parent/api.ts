import { apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { ReportPeriod } from './periodic-report';

/** GET parent/reports/periodic?period=week|month[&studentId] → {items:[...]} (B7). */
export const getParentPeriodicReports = (period: ReportPeriod, studentId?: string) =>
  apiRequest<unknown>(ecPath('parent/reports/periodic'), {
    params: { period, studentId },
  });

/** GET parent/certificates?studentId= → {items:[Certificate]} (B10). */
export const getParentCertificates = (studentId?: string) =>
  apiRequest<unknown>(ecPath('parent/certificates'), {
    params: { studentId },
  });

/** GET parent/transcript?studentId= → Transcript (B10). */
export const getParentTranscript = (studentId?: string) =>
  apiRequest<unknown>(ecPath('parent/transcript'), {
    params: { studentId },
  });
