'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Languages, MousePointerClick, RotateCcw, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { Mascot } from '@/components/gamification/mascot';
import { endpoints } from '@/lib/api/endpoints';
import { asList, idOf, num, str } from '@/lib/api/types';
import { cn } from '@/lib/utils';

const RATINGS = [
  { key: 'again', value: 1, className: 'bg-[linear-gradient(180deg,#fb7185,#e11d48)] text-white shadow-[0_5px_0_#881337]' },
  { key: 'hard', value: 2, className: 'bg-[linear-gradient(180deg,#fcd34d,#d97706)] text-night-950 shadow-[0_5px_0_#92400e]' },
  { key: 'good', value: 3, className: 'bg-[linear-gradient(180deg,#34d399,#059669)] text-white shadow-[0_5px_0_#065f46]' },
  { key: 'easy', value: 4, className: 'bg-[linear-gradient(180deg,#38bdf8,#0284c7)] text-white shadow-[0_5px_0_#075985]' },
] as const;

/** Ôn từ vựng SRS: srs/queue → thẻ lật 3D → srs/review rating FSRS 1–4. */
export function SrsFeature() {
  const t = useTranslations('srs');
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);

  const query = useQuery({ queryKey: ['srs-queue'], queryFn: endpoints.srsQueue, retry: false });
  const review = useMutation({
    mutationFn: (body: Record<string, unknown>) => endpoints.srsReview(body),
  });

  const header = (
    <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Languages} tone="violet" />
  );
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
        <Card className="ec-pop relative overflow-hidden border-mint-400/40">
          <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-mint-500/20 blur-3xl" />
          <CardContent className="relative flex flex-col items-center gap-3 py-12 text-center">
            <Mascot mood="cheer" variant="mint" className="ec-float size-32" />
            <h2 className="text-3xl font-black tracking-tight">{t('doneTitle')}</h2>
            <p className="max-w-md leading-relaxed text-ink-300">{t('doneDesc')}</p>
            <Badge variant="mint" className="px-3.5 py-1.5 text-sm">
              {reviewed} {t('remaining')}
            </Badge>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                setIndex(0);
                setReviewed(0);
                void query.refetch();
              }}
            >
              <RotateCcw aria-hidden /> {t('queueTitle')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const card = cards[index] ?? {};
  const word = str(card, 'front', 'word', 'term', 'vocabulary', 'text') ?? '—';
  const meaning = str(card, 'back', 'meaning', 'definition', 'translation', 'answer');
  const example = str(card, 'example', 'exampleSentence', 'sentence');
  const phonetic = str(card, 'phonetic', 'pronunciation', 'ipa');
  const audioUrl = str(card, 'audioUrl', 'audio');
  const reps = num(card, 'reps');
  const lapses = num(card, 'lapses');

  const speakWord = () => {
    if (audioUrl) {
      void new Audio(audioUrl).play().catch(() => undefined);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleRate = async (rating: number) => {
    try {
      await review.mutateAsync({ cardId: idOf(card), rating });
    } catch {
      // Lỗi mạng vẫn cho qua thẻ để không kẹt phiên ôn; queue tải lại sẽ đúng.
    }
    setReviewed((count) => count + 1);
    setRevealed(false);
    setIndex(index + 1);
    if (index + 1 >= cards.length) {
      void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
      void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      {header}
      <div className="flex items-center gap-3">
        <Progress value={(index / cards.length) * 100} label={t('title')} className="flex-1" barClassName="bg-[linear-gradient(90deg,#8b5cf6,#ec4899)]" />
        <Badge variant="gem" className="shrink-0 px-3 py-1.5">
          {cards.length - index} {t('remaining')}
        </Badge>
      </div>

      <div
        className="ec-flip"
        data-flipped={revealed}
        key={idOf(card) || index}
      >
        <div className="ec-flip-inner min-h-[22rem]">
          {/* Mặt trước */}
          <button
            type="button"
            onClick={() => setRevealed(true)}
            aria-label={`${t('showAnswer')}: ${word}`}
            aria-hidden={revealed}
            tabIndex={revealed ? -1 : 0}
            className="ec-flip-face absolute inset-0 grid w-full place-items-center overflow-hidden rounded-[2rem] border border-gem-400/40 bg-gradient-to-b from-gem-500/25 via-night-900 to-night-950 p-6 text-center shadow-[var(--shadow-pop)] transition hover:border-gem-400/70"
          >
            <span aria-hidden className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-gem-500/25 blur-3xl" />
            <span className="relative grid justify-items-center gap-3">
              <Badge variant="gem">{t('front')}</Badge>
              <span className="text-5xl font-black tracking-tight sm:text-6xl">{word}</span>
              {phonetic ? <span className="text-xl font-semibold text-ink-400">/{phonetic}/</span> : null}
              <span className="mt-2 flex items-center gap-2 text-sm font-extrabold text-gem-300">
                <MousePointerClick className="size-4" aria-hidden /> {t('tapToFlip')}
              </span>
              <span className="flex gap-2">
                {reps != null ? <Badge>{t('reps', { count: reps })}</Badge> : null}
                {lapses != null && lapses > 0 ? (
                  <Badge variant="heart">{t('lapses', { count: lapses })}</Badge>
                ) : null}
              </span>
            </span>
          </button>

          {/* Mặt sau */}
          <div
            aria-hidden={!revealed}
            className="ec-flip-face ec-flip-back absolute inset-0 grid place-items-center overflow-hidden rounded-[2rem] border border-mint-400/40 bg-gradient-to-b from-mint-500/20 via-night-900 to-night-950 p-6 text-center shadow-[var(--shadow-pop)]"
          >
            <span aria-hidden className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-mint-500/20 blur-3xl" />
            <div className="relative grid justify-items-center gap-3">
              <Badge variant="mint">{t('back')}</Badge>
              <p className="text-3xl font-black tracking-tight text-mint-300 sm:text-4xl">
                {meaning ?? word}
              </p>
              <p className="text-lg font-bold text-ink-300">{word}</p>
              {example ? (
                <p className="max-w-md rounded-2xl bg-night-800/80 px-4 py-3 font-medium leading-relaxed text-ink-300">
                  “{example}”
                </p>
              ) : null}
              <Button variant="secondary" onClick={speakWord} tabIndex={revealed ? 0 : -1}>
                <Volume2 aria-hidden /> {word}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {revealed ? (
        <div className="ec-pop grid gap-3">
          <p className="text-center font-extrabold text-ink-300">{t('rateHint')}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATINGS.map((rating) => (
              <button
                key={rating.key}
                type="button"
                disabled={review.isPending}
                onClick={() => void handleRate(rating.value)}
                className={cn(
                  'h-14 rounded-2xl text-base font-black transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-none disabled:opacity-50',
                  rating.className,
                )}
              >
                {t(rating.key)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex justify-center gap-3">
          <Button variant="secondary" size="lg" onClick={speakWord}>
            <Volume2 aria-hidden /> {word}
          </Button>
          <Button size="lg" className="bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] shadow-[0_5px_0_#4c1d95]" onClick={() => setRevealed(true)}>
            {t('showAnswer')}
          </Button>
        </div>
      )}
    </div>
  );
}
