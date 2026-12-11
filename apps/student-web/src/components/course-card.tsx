import { getTranslations } from 'next-intl/server';
import { ArrowRight, BookOpen, Clock3, GraduationCap, Wallet } from 'lucide-react';
import { IconTile } from '@/components/gamification/widgets';
import { Link } from '@/i18n/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { localStr, localTitle, num, str, type ApiRecord } from '@/lib/api/types';
import { formatMoney } from '@/lib/utils';

export async function CourseCard({
  course,
  locale,
}: {
  course: ApiRecord;
  locale: string;
}) {
  const t = await getTranslations({ locale, namespace: 'courses' });
  const level = str(course, 'cefrLevel', 'level', 'stageName', 'stage');
  const description = localStr(course, locale, 'description') ?? str(course, 'summary');
  const price = num(course, 'price', 'tuitionFee', 'fee', 'amount');
  const duration = str(course, 'duration', 'durationText');

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:border-gem-400/60">
      <span aria-hidden className="pointer-events-none absolute -top-16 right-0 size-40 rounded-full bg-gem-500/20 blur-3xl" />
      <CardHeader className="relative">
        <IconTile icon={BookOpen} tone="violet" className="size-12" iconClassName="size-6" />
        <CardTitle className="text-xl">{localTitle(course, locale)}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="mt-auto grid gap-3">
        <div className="flex flex-wrap gap-2">
          {level ? (
            <Badge variant="brand">
              <GraduationCap className="size-3.5" aria-hidden /> {t('level')}: {level}
            </Badge>
          ) : null}
          {duration ? (
            <Badge>
              <Clock3 className="size-3.5" aria-hidden /> {t('duration')}: {duration}
            </Badge>
          ) : null}
          {price != null ? (
            <Badge variant="star">
              <Wallet className="size-3.5" aria-hidden /> {t('price')}: {formatMoney(price, locale)}
            </Badge>
          ) : null}
        </div>
        <Button asChild size="lg">
          <Link href="/trial">
            {t('register')} <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
