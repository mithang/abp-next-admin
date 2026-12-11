'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Headphones, Languages, Puzzle, Swords, Timer } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints, GAME_TYPES, type GameType } from '@/lib/api/endpoints';
import { asList, asRecord, list } from '@/lib/api/types';

const GAME_META: Record<
  GameType,
  { titleKey: string; descKey: string; icon: typeof Headphones; className: string }
> = {
  'daily-listening': {
    titleKey: 'dailyListening',
    descKey: 'dailyListeningDesc',
    icon: Headphones,
    className: 'bg-sky-accent/20 text-sky-accent',
  },
  'sentence-builder': {
    titleKey: 'sentenceBuilder',
    descKey: 'sentenceBuilderDesc',
    icon: Puzzle,
    className: 'bg-brand-500/20 text-brand-300',
  },
  'word-match': {
    titleKey: 'wordMatch',
    descKey: 'wordMatchDesc',
    icon: Languages,
    className: 'bg-gem-500/20 text-gem-300',
  },
  'vocab-challenge': {
    titleKey: 'vocabChallenge',
    descKey: 'vocabChallengeDesc',
    icon: Timer,
    className: 'bg-star-400/20 text-star-300',
  },
  'grammar-battle': {
    titleKey: 'grammarBattle',
    descKey: 'grammarBattleDesc',
    icon: Swords,
    className: 'bg-heart-500/20 text-heart-400',
  },
};

export function GamesFeature() {
  const t = useTranslations('games');
  return (
    <div>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_TYPES.map((game) => {
          const meta = GAME_META[game];
          return (
            <Card key={game} className="flex h-full flex-col">
              <CardHeader>
                <span className={`mb-1 grid size-12 place-items-center rounded-2xl ${meta.className}`}>
                  <meta.icon className="size-7" aria-hidden />
                </span>
                <CardTitle>{t(meta.titleKey)}</CardTitle>
                <CardDescription>{t(meta.descKey)}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button asChild className="w-full">
                  <Link href={`/games/${game}`}>{t('play')}</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/** Một trò chơi: games/{type}/start → nộp đáp án qua learning/attempts. */
export function GameRunnerFeature({ game }: { game: GameType }) {
  const t = useTranslations('games');
  const queryClient = useQueryClient();
  const meta = GAME_META[game];
  const query = useQuery({
    queryKey: ['game', game],
    queryFn: () => endpoints.startGame(game),
  });

  const header = (
    <PageHeader
      title={t(meta.titleKey)}
      subtitle={t(meta.descKey)}
      action={
        <Button asChild variant="ghost">
          <Link href="/games">
            <ArrowLeft aria-hidden /> {t('title')}
          </Link>
        </Button>
      }
    />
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

  const data = asRecord(query.data);
  let questions = list(data, 'questions', 'items');
  if (questions.length === 0) questions = asList(query.data);

  return (
    <div>
      {header}
      <QuestionRunner
        questions={questions}
        gameType={game}
        emptyMessage={t('empty')}
        onSubmitAnswer={(payload) => endpoints.submitAttempt(payload)}
        onFinish={() => {
          void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
        }}
      />
    </div>
  );
}
