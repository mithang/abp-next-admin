'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, idOf, str } from '@/lib/api/types';
import { cn } from '@/lib/utils';

const RATINGS = [
  { key: 'again', value: 1, className: 'bg-heart-500 text-white shadow-[0_4px_0_#9f1239]' },
  { key: 'hard', value: 2, className: 'bg-star-400 text-night-950 shadow-[0_4px_0_#b45309]' },
  { key: 'good', value: 3, className: 'bg-brand-500 text-night-950 shadow-[0_4px_0_#047857]' },
  { key: 'easy', value: 4, className: 'bg-sky-accent text-night-950 shadow-[0_4px_0_#0369a1]' },
] as const;

/** Ôn từ vựng SRS: srs/queue → lật thẻ → srs/review với rating FSRS 1–4. */
export function SrsFeature() {
  const t = useTranslations('srs');
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);

  const query = useQuery({ queryKey: ['srs-queue'], queryFn: endpoints.srsQueue });
  const review = useMutation({
    mutationFn: (body: Record<string, unknown>) => endpoints.srsReview(body),
  });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;
  if (query.isPending) {
    return (
      <>
        {header}
        <LoadingState rows={2} />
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

  const cards = asList(query.data);
  if (cards.length === 0) {
    return (
      <div>
        {header}
        <EmptyState message={t('empty')} />
      </div>
    );
  }
  if (index >= cards.length) {
    return (
      <div>
        {header}
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <CheckCircle2 className="size-12 text-brand-400" aria-hidden />
            <h2 className="text-2xl font-black">{t('doneTitle')}</h2>
            <p className="max-w-md text-ink-300">{t('doneDesc')}</p>
            <Badge variant="brand">
              {reviewed} {t('remaining')}
            </Badge>
          </CardContent>
        </Card>
      </div>
    );
  }

  const card = cards[index] ?? {};
  const word = str(card, 'word', 'front', 'term', 'vocabulary', 'text') ?? '—';
  const meaning = str(card, 'meaning', 'back', 'definition', 'translation', 'answer');
  const example = str(card, 'example', 'exampleSentence', 'sentence');
  const phonetic = str(card, 'phonetic', 'pronunciation', 'ipa');
  const audioUrl = str(card, 'audioUrl', 'audio');

  const handleRate = async (rating: number) => {
    try {
      await review.mutateAsync({
        cardId: idOf(card),
        vocabularyId: str(card, 'vocabularyId') ?? idOf(card),
        rating,
        quality: rating,
      });
    } catch {
      // Lỗi mạng vẫn cho qua thẻ để không kẹt phiên ôn; lần tải sau queue sẽ đúng lại.
    }
    setReviewed((count) => count + 1);
    setRevealed(false);
    setIndex(index + 1);
    if (index + 1 >= cards.length) {
      void queryClient.invalidateQueries({ queryKey: ['srs-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
    }
  };

  return (
    <div>
      {header}
      <div className="mb-4 flex items-center gap-3">
        <Progress value={(index / cards.length) * 100} label={t('title')} className="flex-1" />
        <span className="text-sm font-extrabold text-ink-300">
          {cards.length - index} {t('remaining')}
        </span>
      </div>

      <Card className="ec-pop" key={idOf(card) || index}>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-4xl font-black tracking-tight">{word}</p>
          {phonetic ? <p className="text-lg text-ink-400">/{phonetic}/</p> : null}
          {audioUrl ? (
            <span className="flex items-center gap-2">
              <Volume2 className="size-5 text-sky-accent" aria-hidden />
              {/* eslint-disable-next-line jsx-a11y/media-has-caption -- audio từ vựng từ backend */}
              <audio controls src={audioUrl} />
            </span>
          ) : null}
          {revealed ? (
            <div className="grid gap-2" aria-live="polite">
              {meaning ? <p className="text-xl font-bold text-brand-300">{meaning}</p> : null}
              {example ? <p className="max-w-md text-ink-300">“{example}”</p> : null}
            </div>
          ) : (
            <Button size="lg" variant="secondary" onClick={() => setRevealed(true)}>
              {t('showAnswer')}
            </Button>
          )}
        </CardContent>
      </Card>

      {revealed ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RATINGS.map((rating) => (
            <button
              key={rating.key}
              type="button"
              disabled={review.isPending}
              onClick={() => void handleRate(rating.value)}
              className={cn(
                'h-12 rounded-2xl font-extrabold transition active:translate-y-0.5 disabled:opacity-50',
                rating.className,
              )}
            >
              {t(rating.key)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
