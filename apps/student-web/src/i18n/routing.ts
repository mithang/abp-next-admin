import { defineRouting } from 'next-intl/routing';

/**
 * Tiếng Việt là mặc định và không có prefix (/dashboard),
 * tiếng Anh có prefix /en (/en/dashboard).
 * Nhờ vậy redirect OpenIddict đăng ký trong CONTRACT
 * (http://localhost:3200/auth/callback) khớp nguyên văn.
 */
export const routing = defineRouting({
  locales: ['vi', 'en'],
  defaultLocale: 'vi',
  localePrefix: 'as-needed',
});

export type AppLocale = (typeof routing.locales)[number];
