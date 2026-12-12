import type { Metadata } from 'next';
import { Baloo_2, Be_Vietnam_Pro } from 'next/font/google';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { env } from '@/lib/env';
import { Providers } from '@/components/providers';
import '../globals.css';

/**
 * Typography §5.4 UIUX-STUDENT-REDESIGN: Baloo 2 cho display/tiêu đề/nút/số HUD,
 * Be Vietnam Pro cho body/UI. Cả hai đều có subset vietnamese; Next self-host
 * woff2 lúc build, display swap để không chặn render. Biến CSS được globals.css
 * ánh xạ vào --font-display / --font-sans của Tailwind.
 */
const baloo2 = Baloo_2({
  subsets: ['vietnamese', 'latin'],
  weight: ['700', '800'],
  display: 'swap',
  variable: '--font-baloo',
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: t('metaTitle'), template: '%s' },
    description: t('metaDescription'),
    applicationName: 'English Center',
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} className={`${baloo2.variable} ${beVietnamPro.variable}`}>
      <body>
        <NextIntlClientProvider>
          <Providers locale={locale}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
