/** Cấu hình public (NEXT_PUBLIC_*) — mặc định đúng CONTRACT.md cho dev local. */
export const env = {
  apiBaseUrl: (
    process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:30000/api/english-center'
  ).replace(/\/$/, ''),
  authAuthority: (process.env.NEXT_PUBLIC_AUTH_AUTHORITY ?? 'http://localhost:30000').replace(
    /\/$/,
    '',
  ),
  authClientId: process.env.NEXT_PUBLIC_AUTH_CLIENT_ID ?? 'english-center-student-web',
  authScope:
    process.env.NEXT_PUBLIC_AUTH_SCOPE ?? 'openid profile email roles offline_access lingyun-abp-application',
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3200').replace(/\/$/, ''),
} as const;
