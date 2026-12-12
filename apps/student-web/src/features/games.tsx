'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft,
  Gamepad2,
  Headphones,
  Languages,
  Play,
  Puzzle,
  Swords,
  Target,
  Timer,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import { QuestionRunner } from '@/components/learning/question-runner';
import { endpoints, GAME_TYPES, type GameType } from '@/lib/api/endpoints';
import { asRecord, bool, list, localStr, num, str } from '@/lib/api/types';
import { cn } from '@/lib/utils';

export const GAME_META: Record<
  GameType,
  {
    titleKey: string;
    descKey: string;
    howKey: string;
    icon: LucideIcon;
    tone: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
    gradient: string;
    mascot: 'aqua' | 'mint' | 'violet' | 'gold' | 'coral';
  }
> = {
  'daily-listening': {
    titleKey: 'dailyListening',
    descKey: 'dailyListeningDesc',
    howKey: 'dailyListeningHow',
    icon: Headphones,
    tone: 'sky',
    gradient: 'from-sky-500/25 via-blue-600/10 to-transparent border-sky-400/40',
    mascot: 'aqua',
  },
  'sentence-builder': {
    titleKey: 'sentenceBuilder',
    descKey: 'sentenceBuilderDesc',
    howKey: 'sentenceBuilderHow',
    icon: Puzzle,
    tone: 'mint',
    gradient: 'from-emerald-500/25 via-teal-600/10 to-transparent border-emerald-400/40',
    mascot: 'mint',
  },
  'word-match': {
    titleKey: 'wordMatch',
    descKey: 'wordMatchDesc',
    howKey: 'wordMatchHow',
    icon: Languages,
    tone: 'violet',
    gradient: 'from-violet-500/25 via-purple-600/10 to-transparent border-violet-400/40',
    mascot: 'violet',
  },
  'vocab-challenge': {
    titleKey: 'vocabChallenge',
    descKey: 'vocabChallengeDesc',
    howKey: 'vocabChallengeHow',
    icon: Timer,
    tone: 'gold',
    gradient: 'from-amber-500/25 via-orange-600/10 to-transparent border-amber-400/40',
    mascot: 'gold',
  },
  'grammar-battle': {
    titleKey: 'grammarBattle',
    descKey: 'grammarBattleDesc',
    howKey: 'grammarBattleHow',
    icon: Swords,
    tone: 'coral',
    gradient: 'from-orange-500/25 via-rose-600/10 to-transparent border-orange-400/40',
    mascot: 'coral',
  },
};

function DailyChallengeCard() {
  const t = useTranslations('games');
  const tc = useTranslations('common');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['daily-challenge'],
    queryFn: endpoints.dailyChallenge,
    retry: false,
  });
  const [claiming, setClaiming] = useState(false);
  if (query.isPending || query.isError) return null;
  const data = asRecord(query.data);
  const title = localStr(data, 'vi', 'title');
  const target = num(data, 'targetCorrectCount', 'target') ?? 0;
  const current = num(data, 'correctCount', 'current') ?? 0;
  const completed = bool(data, 'isCompleted', 'completed') ?? false;
  const claimed = bool(data, 'isRewardClaimed', 'claimed') ?? false;
  const reward = num(data, 'rewardSpiritStones', 'reward');
  if (!title && target === 0) return null;

  return (
    <Card className="mb-6 overflow-hidden border-star-400/40 bg-gradient-to-r from-star-400/15 via-night-900 to-gem-500/10">
      <CardContent className="flex flex-wrap items-center gap-4 pt-5">
        <IconTile icon={Target} tone="gold" className="size-14 !rounded-3xl" iconClassName="size-7" />
        <div className="min-w-52 flex-1">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-star-300">
            {t('dailyChallenge')}
          </p>
          <p className="text-lg font-black">{title ?? t('dailyChallenge')}</p>
          <div className="mt-2 flex items-center gap-3">
            <Progress
              className="max-w-xs flex-1"
              barClassName="bg-[linear-gradient(90deg,#f59e0b,#fcd34d)]"
              value={target > 0 ? (current / target) * 100 : 0}
              label={t('dailyChallenge')}
            />
            <span className="text-sm font-extrabold text-ink-300">
              {t('challengeProgress', { current, target })}
            </span>
          </div>
        </div>
        {reward != null ? (
          <Badge variant="gem" className="px-3 py-1.5 text-sm">
            +{reward} {tc('gems')}
          </Badge>
        ) : null}
        {completed && !claimed ? (
          <Button
            variant="star"
            disabled={claiming}
            onClick={() => {
              setClaiming(true);
              endpoints
                .claimDailyChallenge()
                .then(() => {
                  void queryClient.invalidateQueries({ queryKey: ['daily-challenge'] });
                  void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
                })
                .finally(() => setClaiming(false));
            }}
          >
            <Trophy aria-hidden /> {tc('claim')}
          </Button>
        ) : claimed ? (
          <Badge variant="mint" className="px-3 py-1.5 text-sm">
            {tc('claimed')}
          </Badge>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function GamesFeature() {
  const t = useTranslations('games');
  return (
    <div>
      <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Gamepad2} tone="coral" />
      <DailyChallengeCard />
      <SectionTitle icon={Swords} tone="coral">
        {t('arena')}
      </SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_TYPES.map((game, index) => {
          const meta = GAME_META[game];
          return (
            <Link
              key={game}
              href={`/games/${game}`}
              className={cn(
                'group relative overflow-hidden rounded-[var(--radius-card)] border bg-gradient-to-b p-5 shadow-[var(--shadow-pop)] transition-all hover:-translate-y-1 hover:shadow-[0_24px_50px_rgb(0_0_0/0.5)]',
                meta.gradient,
                index === 0 && 'sm:col-span-2 lg:col-span-1',
              )}
            >
              <Mascot
                variant={meta.mascot}
                mood="happy"
                className="absolute -bottom-4 -right-3 size-24 opacity-90 transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:rotate-3"
              />
              <IconTile icon={meta.icon} tone={meta.tone} className="size-14 !rounded-3xl" iconClassName="size-7" />
              <h3 className="mt-4 max-w-[75%] text-xl font-black tracking-tight">
                {t(meta.titleKey)}
              </h3>
              <p className="mt-1.5 max-w-[72%] text-sm leading-relaxed text-ink-300">
                {t(meta.descKey)}
              </p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-black text-ink-100 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)] backdrop-blur transition group-hover:bg-white/20">
                <Play className="size-4" fill="currentColor" aria-hidden /> {t('play')}
              </span>
            </Link>
          );
        })}
        <Link
          href="/membership"
          className="group relative overflow-hidden rounded-[var(--radius-card)] border border-heart-400/40 bg-gradient-to-b from-heart-500/25 via-night-900 to-transparent p-5 shadow-[var(--shadow-pop)] transition-all hover:-translate-y-1"
        >
          <Mascot
            variant="rose"
            mood="cheer"
            className="absolute -bottom-4 -right-3 size-24 transition-transform duration-300 group-hover:-translate-y-1.5"
          />
          <IconTile icon={Swords} tone="rose" className="size-14 !rounded-3xl" iconClassName="size-7" />
          <h3 className="mt-4 max-w-[75%] text-xl font-black tracking-tight">
            {t('arena')}
          </h3>
          <p className="mt-1.5 max-w-[72%] text-sm leading-relaxed text-ink-300">
            {t('grammarBattleDesc')}
          </p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-heart-500 px-4 py-2 text-sm font-black text-white shadow-[0_4px_0_#881337]">
            <Swords className="size-4" aria-hidden /> {t('play')}
          </span>
        </Link>
      </div>
    </div>
  );
}

/** Một trò chơi: màn giới thiệu → games/{type}/start → nộp learning/attempts. */
export function GameRunnerFeature({ game }: { game: GameType }) {
  const t = useTranslations('games');
  const queryClient = useQueryClient();
  const meta = GAME_META[game];
  const [started, setStarted] = useState(false);
  const query = useQuery({
    queryKey: ['game', game],
    queryFn: () => endpoints.startGame(game),
    enabled: started,
    retry: false,
    staleTime: Infinity,
  });

  const header = (
    <PageHeader
      title={t(meta.titleKey)}
      subtitle={t(meta.descKey)}
      icon={meta.icon}
      tone={meta.tone}
      action={
        <Button asChild variant="ghost">
          <Link href="/games">
            <ArrowLeft aria-hidden /> {t('title')}
          </Link>
        </Button>
      }
    />
  );

  if (!started) {
    return (
      <div>
        {header}
        <Card className={cn('relative overflow-hidden bg-gradient-to-b', meta.gradient)}>
          <CardContent className="relative flex flex-col items-center gap-4 py-12 text-center">
            <Mascot variant={meta.mascot} mood="cheer" className="ec-float size-36" />
            <h2 className="text-3xl font-black tracking-tight">{t(meta.titleKey)}</h2>
            <p className="max-w-md leading-relaxed text-ink-300">
              <span className="font-extrabold text-ink-100">{t('howTo')}: </span>
              {t(meta.howKey)}
            </p>
            <Button size="xl" variant="coral" onClick={() => setStarted(true)} className="min-w-64">
              <Play fill="currentColor" aria-hidden /> {t('play')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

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
  const questions = list(data, 'questions', 'items');
  const attemptId = str(data, 'attemptId', 'id');

  return (
    <div>
      {header}
      <QuestionRunner
        key={attemptId ?? game}
        questions={questions}
        hearts={num(data, 'hearts')}
        unlimitedHearts={bool(data, 'unlimitedHearts')}
        mode="game"
        exitHref="/games"
        emptyMessage={t('empty')}
        onCheckAnswer={
          attemptId
            ? (answer) =>
                endpoints.checkAnswer(attemptId, {
                  questionId: answer.questionId,
                  userAnswerJson: answer.userAnswerJson,
                  timeSpentSeconds: answer.timeSpentSeconds,
                })
            : undefined
        }
        onSubmit={(answers) =>
          endpoints.submitAttempt({
            attemptId,
            answers: answers.map((answer) => ({
              questionId: answer.questionId,
              userAnswerJson: answer.userAnswerJson,
              timeSpentSeconds: answer.timeSpentSeconds,
            })),
          })
        }
        onFinish={() => {
          void queryClient.invalidateQueries({ queryKey: ['gamification-profile'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard-student'] });
          void queryClient.invalidateQueries({ queryKey: ['daily-challenge'] });
          void queryClient.invalidateQueries({ queryKey: ['achievements'] });
        }}
        onReplay={() => void query.refetch()}
      />
    </div>
  );
}
