import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CourseCard } from '@/components/course-card';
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
      <h1 className="text-4xl font-black tracking-tight">{t('title')}</h1>
      <p className="mt-2 max-w-2xl text-ink-400">{t('subtitle')}</p>
      {courses.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course, index) => (
            <CourseCard key={String(course['id'] ?? index)} course={course} locale={locale} />
          ))}
        </div>
      ) : (
        <Card className="mt-8">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="max-w-md text-ink-300">{t('empty')}</p>
            <Button asChild>
              <Link href="/trial">{t('register')}</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
