import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

const appPaths = [
  '/dashboard',
  '/path',
  '/learn/',
  '/games',
  '/wrong-answers',
  '/srs',
  '/homework',
  '/exams',
  '/ai',
  '/mastery',
  '/schedule',
  '/tuition',
  '/membership',
  '/notifications',
  '/profile',
  '/parent',
  '/login',
  '/auth/',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [...appPaths, ...appPaths.map((path) => `/en${path}`)],
      },
    ],
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
