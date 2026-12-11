import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { AnyRecord } from '../../lib/normalize';

export const getInvoices = () =>
  apiRequest<unknown>(ecPath('invoices'), { params: { maxResultCount: 50 } });
export const getDebts = () => apiRequest<unknown>(ecPath('debts'));
export const createVietQr = (invoiceId: string) =>
  apiRequest<AnyRecord>(ecPath('payments/vietqr'), {
    method: 'POST',
    body: { invoiceId },
  });
export const getMemberships = () =>
  apiRequest<unknown>(ecPath('memberships'), { params: { maxResultCount: 50 } });
export const purchaseMembership = (id: string) =>
  apiRequest<AnyRecord>(apiPath(ecPath('memberships'), id, 'purchase'), {
    method: 'POST',
    body: {},
  });
