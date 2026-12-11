import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { TrialForm } from '@/features/trial-form';
import { publicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'trial' });
  return publicMetadata({
    locale,
    path: '/trial',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function TrialPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'trial' });

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-4xl font-black tracking-tight">{t('title')}</h1>
      <p className="mb-8 mt-2 text-ink-400">{t('subtitle')}</p>
      <TrialForm />
    </div>
  );
}
