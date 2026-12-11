import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot, MenuRow, SectionTitle } from '../../components/game-ui';
import { AppButton } from '../../components/ui/AppButton';

const GAMES = [
  { type: 'daily-listening', icon: '🎧', titleKey: 'games.dailyListening', descKey: 'games.descDailyListening', accent: '#38BDF8' },
  { type: 'sentence-builder', icon: '🧩', titleKey: 'games.sentenceBuilder', descKey: 'games.descSentenceBuilder', accent: '#A78BFA' },
  { type: 'word-match', icon: '🔗', titleKey: 'games.wordMatch', descKey: 'games.descWordMatch', accent: '#34D399' },
  { type: 'vocab-challenge', icon: '🏰', titleKey: 'games.vocabChallenge', descKey: 'games.descVocabChallenge', accent: '#F59E0B' },
  { type: 'grammar-battle', icon: '⚔️', titleKey: 'games.grammarBattle', descKey: 'games.descGrammarBattle', accent: '#F87171' },
] as const;

export default function GamesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <GameScreen title={`🎮 ${t('games.title')}`} testID="games-screen">
      <Mascot emoji="🎮" size={56} />
      <VStack space="md">
        {GAMES.map((g) => (
          <GameCard key={g.type} accent={g.accent}>
            <Text className="text-4xl">{g.icon}</Text>
            <Heading size="md">{t(g.titleKey)}</Heading>
            <Text className="text-muted-foreground">{t(g.descKey)}</Text>
            <AppButton
              title={`▶️ ${t('games.play')}`}
              onPress={() =>
                router.push({ pathname: '/game/[type]', params: { type: g.type } } as never)
              }
              testID={`game-${g.type}`}
            />
          </GameCard>
        ))}
      </VStack>
      <SectionTitle>🏆 {t('social.battle')}</SectionTitle>
      <VStack space="sm">
        <MenuRow icon="⚔️" title={t('social.battle')} href="/battle" />
        <MenuRow icon="📊" title={t('social.leaderboard')} href="/battle" />
        <MenuRow icon="❌" title={t('study.wrongAnswers')} href="/wrong-answers" />
        <MenuRow icon="🃏" title={t('study.srs')} href="/srs" />
      </VStack>
    </GameScreen>
  );
}
