import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

/** Chỉ trang công khai; khu học viên không đưa vào sitemap. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['', '/courses', '/placement', '/trial'];
  return paths.flatMap((path) => [
    {
      url: `${env.siteUrl}${path || '/'}`,
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 1 : 0.8,
      alternates: {
        languages: {
          vi: `${env.siteUrl}${path || '/'}`,
          en: `${env.siteUrl}/en${path}`,
        },
      },
    },
    {
      url: `${env.siteUrl}/en${path}`,
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 0.9 : 0.7,
    },
  ]);
}
