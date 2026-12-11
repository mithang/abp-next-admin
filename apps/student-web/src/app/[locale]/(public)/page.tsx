import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  Flame,
  Gamepad2,
  Gem,
  Heart,
  Languages,
  Map,
  Mic,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { CourseCard } from '@/components/course-card';
import { fetchPublicCourses } from '@/lib/server-courses';
import { publicMetadata } from '@/lib/seo';
import { env } from '@/lib/env';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return publicMetadata({
    locale,
    path: '',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'home' });
  const courses = await fetchPublicCourses(locale);

  const features = [
    { icon: Map, title: t('featurePath'), desc: t('featurePathDesc') },
    { icon: Gamepad2, title: t('featureGames'), desc: t('featureGamesDesc') },
    { icon: Languages, title: t('featureSrs'), desc: t('featureSrsDesc') },
    { icon: Mic, title: t('featureAi'), desc: t('featureAiDesc') },
    { icon: Users, title: t('featureParent'), desc: t('featureParentDesc') },
    { icon: Trophy, title: t('featureRewards'), desc: t('featureRewardsDesc') },
  ];
  const stages = [t('stage1'), t('stage2'), t('stage3'), t('stage4')];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'English Center',
    url: env.siteUrl,
    description: t('metaDescription'),
  };

  return (
    <div className="grid gap-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="grid items-center gap-8 pt-4 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Badge variant="brand" className="mb-4">
            <Sparkles className="size-3.5" aria-hidden /> English Center
          </Badge>
          <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl">
            {t('heroTitle')}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-300">{t('heroSubtitle')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/trial">{t('ctaTrial')}</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/placement">{t('ctaPlacement')}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/dashboard">{t('ctaLogin')}</Link>
            </Button>
          </div>
        </div>

        <Card aria-hidden className="ec-pop">
          <CardContent className="grid gap-4 pt-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-extrabold">
                <Flame className="size-6 text-star-400" /> 7 {locale === 'en' ? 'days' : 'ngày'}
              </span>
              <span className="flex gap-2">
                <Badge variant="heart">
                  <Heart className="size-3.5" /> 5
                </Badge>
                <Badge variant="star">
                  <Star className="size-3.5" /> 128
                </Badge>
                <Badge variant="gem">
                  <Gem className="size-3.5" /> 42
                </Badge>
              </span>
            </div>
            <div className="grid gap-2">
              {stages.map((stage, index) => (
                <div
                  key={stage}
                  className="flex items-center gap-3 rounded-2xl bg-night-800 px-4 py-3"
                  style={{ marginLeft: `${index * 1.25}rem` }}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-500 font-black text-night-950">
                    {index + 1}
                  </span>
                  <span className="font-bold">{stage}</span>
                  <span className="ml-auto flex gap-0.5 text-star-400">
                    {Array.from({ length: 3 }).map((_, star) => (
                      <Star
                        key={star}
                        className="size-4"
                        fill={star <= index ? 'currentColor' : 'none'}
                      />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="mb-6 text-3xl font-black tracking-tight">
          {t('featuresTitle')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title}>
              <CardHeader>
                <span className="mb-1 grid size-11 place-items-center rounded-2xl bg-brand-500/15 text-brand-300">
                  <feature.icon className="size-6" aria-hidden />
                </span>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.desc}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="courses-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 id="courses-heading" className="text-3xl font-black tracking-tight">
            {t('coursesTitle')}
          </h2>
          <Button asChild variant="ghost">
            <Link href="/courses">{t('stagesTitle')} →</Link>
          </Button>
        </div>
        {courses.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.slice(0, 6).map((course, index) => (
              <CourseCard key={String(course['id'] ?? index)} course={course} locale={locale} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center text-ink-300">{t('coursesEmpty')}</CardContent>
          </Card>
        )}
      </section>

      <section className="rounded-[var(--radius-card)] border border-brand-500/40 bg-brand-500/10 p-8 text-center">
        <h2 className="text-2xl font-black tracking-tight">{t('finalCtaTitle')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink-300">{t('finalCtaDesc')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/trial">{t('ctaTrial')}</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/placement">{t('ctaPlacement')}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
