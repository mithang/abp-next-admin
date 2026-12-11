import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BookOpen } from 'lucide-react';
import { CourseCard } from '@/components/course-card';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile } from '@/components/gamification/widgets';
import { fetchPublicCourses } from '@/lib/server-courses';
import { publicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'courses' });
  return publicMetadata({
    locale,
    path: '/courses',
    title: t('metaTitle'),
    description: t('metaDescription'),
  });
}

export default async function CoursesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'courses' });
  const courses = await fetchPublicCourses(locale);

  return (
    <div>
      <div className="ec-rise flex items-center gap-4">
        <IconTile icon={BookOpen} tone="violet" className="size-14 !rounded-3xl" iconClassName="size-7" />
        <div>
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">{t('title')}</h1>
          <p className="mt-1.5 max-w-2xl text-lg text-ink-400">{t('subtitle')}</p>
        </div>
      </div>
      {courses.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course, index) => (
            <CourseCard key={String(course['id'] ?? index)} course={course} locale={locale} />
          ))}
        </div>
      ) : (
        <Card className="relative mt-8 overflow-hidden border-gem-400/30">
          <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-gem-500/20 blur-3xl" />
          <CardContent className="relative flex flex-col items-center gap-4 py-10 text-center">
            <Mascot mood="sleep" variant="violet" className="ec-float size-28" />
            <p className="max-w-md font-semibold leading-relaxed text-ink-300">{t('empty')}</p>
            <Button asChild size="lg">
              <Link href="/trial">{t('register')}</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
