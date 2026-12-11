import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Bỏ qua api, _next, file tĩnh có đuôi mở rộng (robots.txt, sitemap.xml, icon...)
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
