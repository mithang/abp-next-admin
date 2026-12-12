/** Permission EnglishCenter.<Feature>.<Action> theo CONTRACT. */
const crud = (f: string) => ({
  Default: `EnglishCenter.${f}`, Create: `EnglishCenter.${f}.Create`,
  Edit: `EnglishCenter.${f}.Edit`, Delete: `EnglishCenter.${f}.Delete`,
});
export const EcPermissions = {
  Dashboard: 'EnglishCenter.Dashboard', Branches: crud('Branches'), Rooms: crud('Rooms'),
  Shifts: crud('Shifts'), AcademicTerms: crud('AcademicTerms'), Leads: crud('Leads'),
  Appointments: crud('Appointments'), Students: crud('Students'), Parents: crud('Parents'),
  Teachers: crud('Teachers'), Courses: crud('Courses'), Questions: crud('Questions'),
  Classes: crud('Classes'), Sessions: crud('Sessions'), Attendance: crud('Attendance'),
  TuitionPackages: crud('TuitionPackages'), Invoices: crud('Invoices'),
  Payments: crud('Payments'), Payroll: crud('Payroll'), Memberships: crud('Memberships'),
  Gamification: crud('Gamification'), Renewals: crud('Renewals'), Reconciliation: crud('Reconciliation'),
  StudentRequests: { Default: 'EnglishCenter.StudentRequests', Create: 'EnglishCenter.StudentRequests.Create', Edit: 'EnglishCenter.StudentRequests.Edit', Delete: 'EnglishCenter.StudentRequests.Delete', Approve: 'EnglishCenter.StudentRequests.Approve' },
  Stories: { Default: 'EnglishCenter.Stories', Manage: 'EnglishCenter.Stories.Manage' },
  League: 'EnglishCenter.League',
  Reports: 'EnglishCenter.Reports',
  Settings: 'EnglishCenter.Settings', SettingsEdit: 'EnglishCenter.Settings.Edit',
};
export const permPrefix = (f: string) => `EnglishCenter.${f}`;
