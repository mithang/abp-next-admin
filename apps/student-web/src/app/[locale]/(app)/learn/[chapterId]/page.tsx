import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LearnChapterFeature } from '@/features/learn-chapter';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; chapterId: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'learn' });
  return { title: t('title') };
}

export default async function LearnChapterPage({
  params,
}: {
  params: Promise<{ locale: string; chapterId: string }>;
}) {
  const { locale, chapterId } = await params;
  setRequestLocale(locale);
  return <LearnChapterFeature chapterId={chapterId} />;
}
