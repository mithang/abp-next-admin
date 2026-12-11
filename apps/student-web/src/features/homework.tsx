'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { BookOpenCheck, CalendarClock, CheckCircle2, Send } from 'lucide-react';
import { IconTile } from '@/components/gamification/widgets';
import { Mascot } from '@/components/gamification/mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Label, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, bool, idOf, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { formatDate } from '@/lib/utils';

function HomeworkItem({ homework }: { homework: ApiRecord }) {
  const t = useTranslations('homework');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [answer, setAnswer] = useState('');
  const submitted =
    bool(homework, 'isSubmitted', 'submitted') ??
    (str(homework, 'status') ?? '').toLowerCase().includes('submit');
  const due = str(homework, 'dueDate', 'deadline', 'dueAt');
  const description = str(homework, 'description', 'content', 'instruction');

  const submit = useMutation({
    mutationFn: () =>
      endpoints.submitHomework({
        homeworkId: idOf(homework),
        answer,
        content: answer,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['homeworks'] });
    },
  });

  return (
    <Card className="overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-400/50">
      <CardContent className="grid gap-3 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="flex items-center gap-3 text-lg font-extrabold">
            <IconTile icon={BookOpenCheck} tone={submitted || submit.isSuccess ? 'mint' : 'sky'} className="size-11" iconClassName="size-5" />
            {titleOf(homework)}
          </p>
          <Badge variant={submitted || submit.isSuccess ? 'mint' : 'star'}>
            {submitted || submit.isSuccess ? t('submitted') : t('notSubmitted')}
          </Badge>
        </div>
        {description ? <p className="whitespace-pre-line text-ink-300">{description}</p> : null}
        {due ? (
          <p className="flex items-center gap-1.5 text-sm font-bold text-star-300">
            <CalendarClock className="size-4" aria-hidden />
            {t('due')}: {formatDate(due, locale, true)}
          </p>
        ) : null}
        {submit.isSuccess ? (
          <p role="status" className="flex items-center gap-3 rounded-3xl border border-mint-400/40 bg-mint-500/10 px-4 py-3 font-extrabold text-mint-300">
            <Mascot mood="cheer" variant="mint" className="size-12" />
            <CheckCircle2 className="size-5" aria-hidden /> {t('submitSuccess')}
          </p>
        ) : !submitted ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (answer.trim()) submit.mutate();
            }}
            className="grid gap-3"
          >
            <div>
              <Label htmlFor={`hw-${idOf(homework)}`}>{t('title')}</Label>
              <Textarea
                id={`hw-${idOf(homework)}`}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder={t('answerPlaceholder')}
                required
              />
            </div>
            {submit.isError ? (
              <p role="alert" className="text-sm font-semibold text-heart-400">
                {submit.error instanceof Error ? submit.error.message : ''}
              </p>
            ) : null}
            <Button type="submit" size="lg" variant="mint" disabled={submit.isPending || !answer.trim()} className="justify-self-start">
              <Send aria-hidden /> {t('submitHomework')}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function HomeworkFeature() {
  const t = useTranslations('homework');
  const query = useQuery({ queryKey: ['homeworks'], queryFn: endpoints.homeworks });
  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} icon={BookOpenCheck} tone="sky" />;

  if (query.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }
  const items = asList(query.data);
  return (
    <div>
      {header}
      {items.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <ul className="grid gap-4">
          {items.map((item, index) => (
            <li key={idOf(item) || index}>
              <HomeworkItem homework={item} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
