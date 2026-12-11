/**
 * Cấu hình English Center Student Mobile.
 * Public client OpenIddict + PKCE, không secret trong bundle.
 * Mặc định backend AllInOne localhost:30000 (web export dev).
 */
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:30000',
  authority: process.env.EXPO_PUBLIC_OIDC_AUTHORITY ?? 'http://localhost:30000',
  clientId:
    process.env.EXPO_PUBLIC_OIDC_CLIENT_ID ?? 'english-center-student-mobile',
  scopes: [
    'openid',
    'profile',
    'email',
    'roles',
    'offline_access',
    'lingyun-abp-application',
  ],
  redirectScheme: 'englishcenter',
  redirectPath: 'auth',
  apiBasePath: '/api/english-center',
  easProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '',
};

export function apiUrl(path: string): string {
  const base = config.apiUrl.replace(/\/$/, '');
  return path.startsWith('/') ? `${base}${path}` : `${base}/${path}`;
}

/** Route English Center theo CONTRACT: /api/english-center/<path>. */
export function ecPath(path: string): string {
  return `${config.apiBasePath}/${path.replace(/^\//, '')}`;
}
