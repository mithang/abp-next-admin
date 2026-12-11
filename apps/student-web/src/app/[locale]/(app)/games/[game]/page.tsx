import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { GameRunnerFeature } from '@/features/games';
import { GAME_TYPES, type GameType } from '@/lib/api/endpoints';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; game: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'games' });
  return { title: t('title') };
}

export default async function GamePage({
  params,
}: {
  params: Promise<{ locale: string; game: string }>;
}) {
  const { locale, game } = await params;
  setRequestLocale(locale);
  if (!GAME_TYPES.includes(game as GameType)) notFound();
  return <GameRunnerFeature game={game as GameType} />;
}
