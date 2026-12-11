import { getTranslations } from 'next-intl/server';
import { BookOpen } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { num, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { formatMoney } from '@/lib/utils';

export async function CourseCard({
  course,
  locale,
}: {
  course: ApiRecord;
  locale: string;
}) {
  const t = await getTranslations({ locale, namespace: 'courses' });
  const level = str(course, 'level', 'cefrLevel', 'stageName', 'stage');
  const description = str(course, 'description', 'summary');
  const price = num(course, 'price', 'tuitionFee', 'fee', 'amount');
  const duration = str(course, 'duration', 'durationText');

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <span className="mb-1 grid size-11 place-items-center rounded-2xl bg-gem-500/20 text-gem-300">
          <BookOpen className="size-6" aria-hidden />
        </span>
        <CardTitle>{titleOf(course)}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="mt-auto grid gap-3">
        <div className="flex flex-wrap gap-2">
          {level ? (
            <Badge variant="brand">
              {t('level')}: {level}
            </Badge>
          ) : null}
          {duration ? (
            <Badge>
              {t('duration')}: {duration}
            </Badge>
          ) : null}
          {price != null ? (
            <Badge variant="star">
              {t('price')}: {formatMoney(price, locale)}
            </Badge>
          ) : null}
        </div>
        <Button asChild variant="secondary">
          <Link href="/trial">{t('register')}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
