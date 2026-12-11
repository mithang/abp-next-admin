import type { Metadata } from 'next';
import { env } from './env';

/** Metadata trang công khai: canonical + hreflang vi/en + OpenGraph. */
export function publicMetadata({
  locale,
  path,
  title,
  description,
}: {
  locale: string;
  /** Đường dẫn không prefix locale, ví dụ '' | '/courses' */
  path: string;
  title: string;
  description: string;
}): Metadata {
  const viUrl = `${env.siteUrl}${path || '/'}`;
  const enUrl = `${env.siteUrl}/en${path}`;
  return {
    title,
    description,
    alternates: {
      canonical: locale === 'en' ? enUrl : viUrl,
      languages: { vi: viUrl, en: enUrl, 'x-default': viUrl },
    },
    openGraph: {
      title,
      description,
      url: locale === 'en' ? enUrl : viUrl,
      siteName: 'English Center',
      locale: locale === 'en' ? 'en_US' : 'vi_VN',
      type: 'website',
    },
    twitter: { card: 'summary', title, description },
    robots: { index: true, follow: true },
  };
}

/** Khu học viên / phụ huynh: không index. */
export const noIndexMetadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};
