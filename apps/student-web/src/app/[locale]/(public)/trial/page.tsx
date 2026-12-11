import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Sparkles } from 'lucide-react';
import { TrialForm } from '@/features/trial-form';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile } from '@/components/gamification/widgets';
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
      <div className="ec-rise mb-8 flex items-center gap-4">
        <Mascot mood="cheer" variant="mint" className="ec-bob size-24 shrink-0" />
        <div>
          <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.2em] text-mint-300">
            <Sparkles className="size-4" aria-hidden /> English Center
          </p>
          <h1 className="mt-1 text-4xl font-black tracking-tight">{t('title')}</h1>
          <p className="mt-1.5 leading-relaxed text-ink-400">{t('subtitle')}</p>
        </div>
      </div>
      <TrialForm />
    </div>
  );
}
