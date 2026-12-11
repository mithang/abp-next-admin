import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ClipboardCheck } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { publicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'placementPublic' });
  return publicMetadata({
    locale,
    path: '/placement',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function PlacementPublicPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'placementPublic' });
  const steps = [t('how1'), t('how2'), t('how3')];

  return (
    <div className="mx-auto max-w-3xl">
      <span className="mb-4 grid size-14 place-items-center rounded-3xl bg-gem-500/20 text-gem-300">
        <ClipboardCheck className="size-8" aria-hidden />
      </span>
      <h1 className="text-4xl font-black tracking-tight">{t('title')}</h1>
      <p className="mt-3 text-lg text-ink-300">{t('subtitle')}</p>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>{t('howTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-4">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-500 font-black text-night-950">
                  {index + 1}
                </span>
                <span className="pt-1 text-ink-300">{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/exams">{t('startCta')}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/trial">{t('trialCta')}</Link>
        </Button>
      </div>
    </div>
  );
}
