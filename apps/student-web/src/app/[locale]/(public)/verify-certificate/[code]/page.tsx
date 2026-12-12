import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { VerifyCertificateFeature } from '@/features/certificates';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'certificates' });
  return { title: t('verifyTitle'), description: t('verifySubtitle') };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  return <VerifyCertificateFeature initialCode={decodeURIComponent(code)} />;
}
