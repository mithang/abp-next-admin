import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  ArrowRight,
  Check,
  Flame,
  Gamepad2,
  Gem,
  Heart,
  Languages,
  Lock,
  Map,
  Mic,
  Play,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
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
    { icon: Map, tone: 'mint' as const, title: t('featurePath'), desc: t('featurePathDesc') },
    { icon: Gamepad2, tone: 'coral' as const, title: t('featureGames'), desc: t('featureGamesDesc') },
    { icon: Languages, tone: 'violet' as const, title: t('featureSrs'), desc: t('featureSrsDesc') },
    { icon: Mic, tone: 'sky' as const, title: t('featureAi'), desc: t('featureAiDesc') },
    { icon: Users, tone: 'mint' as const, title: t('featureParent'), desc: t('featureParentDesc') },
    { icon: Trophy, tone: 'gold' as const, title: t('featureRewards'), desc: t('featureRewardsDesc') },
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

      <section className="relative grid items-center gap-10 pt-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="ec-rise">
          <Badge variant="brand" className="mb-5 px-3.5 py-1.5 text-sm">
            <Sparkles className="size-4" aria-hidden /> English Center
          </Badge>
          <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl">
            {t('heroTitle')}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-300">{t('heroSubtitle')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="xl" variant="mint">
              <Link href="/trial">
                {t('ctaTrial')} <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild size="xl" variant="secondary">
              <Link href="/placement">{t('ctaPlacement')}</Link>
            </Button>
            <Button asChild size="xl" variant="ghost">
              <Link href="/dashboard">{t('ctaLogin')}</Link>
            </Button>
          </div>
          <div className="mt-8 flex items-center gap-3">
            <Mascot mood="cheer" className="ec-bob size-16 shrink-0" />
            <p className="relative rounded-3xl rounded-bl-md border border-night-600 bg-night-800/95 px-4 py-2.5 font-extrabold shadow-[var(--shadow-pop)]">
              {t('mascotBubble')}
            </p>
          </div>
        </div>

        <div aria-hidden className="ec-pop relative mx-auto w-full max-w-md">
          <span className="pointer-events-none absolute -inset-x-2 -inset-y-8 rounded-full bg-brand-500/20 blur-3xl sm:-inset-8" />
          <Card className="relative overflow-hidden border-brand-400/40 bg-gradient-to-b from-night-850 to-night-950 shadow-[0_30px_70px_rgb(0_0_0/0.55)]">
            <CardContent className="grid gap-4 pt-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 rounded-full border border-coral-400/30 bg-coral-500/10 px-3 py-1.5 font-black">
                  <Flame className="size-5 text-coral-400" fill="currentColor" /> 7 {t('mockStreak')}
                </span>
                <span className="flex gap-1.5">
                  <Badge variant="heart"><Heart className="size-3.5" fill="currentColor" /> 5</Badge>
                  <Badge variant="star"><Star className="size-3.5" fill="currentColor" /> 128</Badge>
                  <Badge variant="gem"><Gem className="size-3.5" /> 42</Badge>
                </span>
              </div>
              <div className="flex items-center gap-4 rounded-3xl border border-white/10 bg-night-950/60 p-4">
                <Mascot mood="happy" className="ec-bob size-20 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black uppercase tracking-wider text-brand-300">{t('previewPath')}</p>
                  <p className="truncate text-lg font-black">{stages[0]} · Unit 1</p>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-night-700">
                    <div className="h-full w-2/3 rounded-full bg-[linear-gradient(90deg,#0ea5e9,#2dd4bf,#a3e635)]" />
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-ink-400">{t('mockGoal')} · 67%</p>
                </div>
              </div>
              <ol className="relative grid gap-3 px-1">
                {stages.map((stage, index) => (
                  <li
                    key={stage}
                    className="flex items-center gap-3.5"
                    style={{ transform: `translateX(${[0, 1.6, 2.4, 1.2][index] ?? 0}rem)` }}
                  >
                    <span
                      className={
                        'grid size-14 shrink-0 place-items-center rounded-full text-white ' +
                        (index === 0
                          ? 'bg-gradient-to-b from-mint-300 to-teal-600 shadow-[0_6px_0_#064e3b]'
                          : index === 1
                            ? 'ec-pulse-ring bg-gradient-to-b from-sky-300 to-blue-600 shadow-[0_6px_0_#1e3a8a]'
                            : 'border-2 border-night-600 bg-night-800 text-ink-400 shadow-[0_6px_0_#04060f]')
                      }
                    >
                      {index === 0 ? (
                        <Check className="size-7" strokeWidth={3.5} />
                      ) : index === 1 ? (
                        <Play className="ml-0.5 size-7" fill="currentColor" />
                      ) : (
                        <Lock className="size-6" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-black">{stage}</span>
                      <span className="flex gap-0.5 text-star-400">
                        {Array.from({ length: 3 }).map((_, star) => (
                          <Star
                            key={star}
                            className="size-4"
                            fill={index === 0 && star < 3 ? 'currentColor' : index === 1 && star < 1 ? 'currentColor' : 'none'}
                          />
                        ))}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <SectionTitle icon={Sparkles} tone="violet" id="features-heading">
          {t('featuresTitle')}
        </SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} className="transition hover:-translate-y-1 hover:border-brand-400/50">
              <CardHeader>
                <IconTile icon={feature.icon} tone={feature.tone} className="size-12" iconClassName="size-6" />
                <CardTitle className="text-xl">{feature.title}</CardTitle>
                <CardDescription>{feature.desc}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="courses-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 id="courses-heading" className="text-3xl font-black tracking-tight sm:text-4xl">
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

      <section className="relative overflow-hidden rounded-[2rem] border border-brand-400/40 bg-gradient-to-br from-brand-500/25 via-night-900 to-gem-500/15 p-8 text-center shadow-[var(--shadow-pop)] sm:p-12">
        <Mascot mood="cheer" className="ec-float mx-auto mb-4 size-28" />
        <h2 className="text-3xl font-black tracking-tight">{t('finalCtaTitle')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-ink-300">{t('finalCtaDesc')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild size="xl" variant="mint">
            <Link href="/trial">{t('ctaTrial')}</Link>
          </Button>
          <Button asChild size="xl" variant="secondary">
            <Link href="/placement">{t('ctaPlacement')}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
