import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowRight, ClipboardCheck, Sparkles } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile } from '@/components/gamification/widgets';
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
      <div className="ec-rise relative overflow-hidden rounded-[2rem] border border-gem-400/40 bg-gradient-to-br from-gem-500/25 via-night-900 to-brand-500/10 p-6 shadow-[var(--shadow-pop)] sm:p-8">
        <Mascot variant="violet" mood="think" className="ec-float absolute -bottom-5 right-2 hidden size-36 sm:block" />
        <IconTile icon={ClipboardCheck} tone="violet" className="size-14 !rounded-3xl" iconClassName="size-7" />
        <h1 className="mt-4 max-w-[78%] text-4xl font-black tracking-tight sm:text-5xl">{t('title')}</h1>
        <p className="mt-3 max-w-[78%] text-lg leading-relaxed text-ink-300">{t('subtitle')}</p>
        <ol aria-hidden className="mt-6 flex max-w-md items-end gap-1.5">
          {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level, index) => (
            <li
              key={level}
              className={
                'grid flex-1 place-items-center rounded-t-2xl border px-1 py-2 text-xs font-black ' +
                (index === 1
                  ? 'border-gem-400 bg-gradient-to-b from-gem-400 to-purple-700 text-white'
                  : 'border-night-600 bg-night-800/80 text-ink-400')
              }
              style={{ height: `${2.4 + index * 0.5}rem` }}
            >
              {level}
            </li>
          ))}
        </ol>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>{t('howTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-4">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-b from-gem-400 to-purple-700 font-black text-white shadow-[0_4px_0_#4c1d95]">
                  {index + 1}
                </span>
                <span className="pt-2 font-semibold leading-relaxed text-ink-300">{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button
          asChild
          size="xl"
          className="h-auto min-h-16 w-full whitespace-normal py-3 text-center leading-snug sm:w-auto bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] shadow-[0_5px_0_#4c1d95]"
        >
          <Link href="/exams">
            <Sparkles aria-hidden /> {t('startCta')} <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button
          asChild
          size="xl"
          variant="outline"
          className="h-auto min-h-16 w-full whitespace-normal py-3 text-center leading-snug sm:w-auto"
        >
          <Link href="/trial">{t('trialCta')}</Link>
        </Button>
      </div>
    </div>
  );
}
