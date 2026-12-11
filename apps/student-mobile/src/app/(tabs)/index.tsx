import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import {
  GameCard,
  GameScreen,
  LanguageToggle,
  Mascot,
  MenuRow,
  ProgressBar,
  QueryState,
  SectionTitle,
  StatPill,
  StatRow,
} from '../../components/game-ui';
import { AppButton } from '../../components/ui/AppButton';
import { useAuthStore } from '../../stores/auth-store';
import {
  checkIn,
  feedPet,
  getGamificationProfile,
  getStudentDashboard,
} from '../../features/home/api';
import {
  asArray,
  asRecord,
  pickNum,
  pickStr,
  titleOf,
} from '../../lib/normalize';

/** Trung tâm học tập: nhiệm vụ hôm nay, tim/sao/linh thạch/streak/thú cưng. */
export default function HomeScreen() {
  const { t } = useTranslation();
  const userName = useAuthStore((s) => s.userName);
  const qc = useQueryClient();
  const dashboard = useQuery({ queryKey: ['ec', 'dashboard'], queryFn: getStudentDashboard });
  const profile = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec'] });
  const checkInMut = useMutation({ mutationFn: checkIn, onSuccess: invalidate });
  const feedMut = useMutation({ mutationFn: feedPet, onSuccess: invalidate });

  const dash = asRecord(dashboard.data);
  const game = { ...asRecord(dash.gamification), ...asRecord(profile.data) };
  const pet = asRecord(game.pet ?? dash.pet);
  const tasks = asArray(dash, 'todayTasks', 'tasks', 'missions', 'dailyMissions');
  const level = pickNum(game, ['level', 'currentLevel'], 1);
  const levelProgress = pickNum(game, ['levelProgress', 'progressPercent', 'xpPercent']);

  return (
    <GameScreen title={t('home.title')} testID="home-screen">
      <View className="flex-row items-center justify-between">
        <Heading size="lg">
          {t('home.hello')}{userName ? `, ${userName}` : ''} 👋
        </Heading>
        <LanguageToggle />
      </View>

      <QueryState
        isLoading={dashboard.isLoading || profile.isLoading}
        isError={dashboard.isError && profile.isError}
        error={dashboard.error ?? profile.error}
        onRetry={() => { void dashboard.refetch(); void profile.refetch(); }}
      >
        <VStack space="md">
          <GameCard accent="#8B5CF6">
            <Mascot emoji={pickStr(pet, ['emoji', 'icon'], '🦊')} size={64} />
            <Text className="text-center text-base font-bold">
              {pickStr(pet, ['name', 'petName'], t('home.pet'))} • {t('home.level')} {level}/12
            </Text>
            {levelProgress > 0 ? <ProgressBar percent={levelProgress} /> : null}
            <StatRow>
              <StatPill icon="❤️" value={String(pickNum(game, ['hearts', 'heartCount']))} label={t('home.hearts')} />
              <StatPill icon="⭐" value={String(pickNum(game, ['stars', 'totalStars']))} label={t('home.stars')} />
              <StatPill icon="💎" value={String(pickNum(game, ['gems', 'gemCount', 'diamonds']))} label={t('home.gems')} />
              <StatPill icon="🔥" value={String(pickNum(game, ['streak', 'streakDays', 'currentStreak']))} label={t('home.streak')} />
            </StatRow>
            <View className="flex-row gap-2">
              <View className="flex-1">
                <AppButton title={`🎁 ${t('home.checkIn')}`} onPress={() => checkInMut.mutate()} loading={checkInMut.isPending} />
              </View>
              <View className="flex-1">
                <AppButton title={`🍎 ${t('home.feedPet')}`} variant="outline" onPress={() => feedMut.mutate()} loading={feedMut.isPending} />
              </View>
            </View>
            {checkInMut.isError || feedMut.isError ? (
              <Text className="text-destructive">{t('common.failed')}</Text>
            ) : null}
          </GameCard>

          <SectionTitle>🎯 {t('home.todayTasks')}</SectionTitle>
          {tasks.length ? (
            tasks.map((task, i) => (
              <GameCard key={pickStr(task, ['id'], String(i))}>
                <Text className="text-base font-semibold">{titleOf(task, `${t('home.todayTasks')} ${i + 1}`)}</Text>
                <ProgressBar
                  percent={
                    pickNum(task, ['progressPercent']) ||
                    (pickNum(task, ['target', 'goal'])
                      ? (pickNum(task, ['progress', 'current']) / pickNum(task, ['target', 'goal'])) * 100
                      : 0)
                  }
                />
                <Text className="text-sm text-muted-foreground">
                  {pickNum(task, ['progress', 'current'])}/{pickNum(task, ['target', 'goal'])} • ⭐ {pickNum(task, ['rewardStars', 'stars'])}
                </Text>
              </GameCard>
            ))
          ) : (
            <GameCard><Text>{t('home.noTasks')}</Text></GameCard>
          )}
        </VStack>
      </QueryState>

      <SectionTitle>⚡ {t('home.quickLearn')}</SectionTitle>
      <VStack space="sm">
        <MenuRow icon="🗺️" title={t('path.title')} href="/(tabs)/path" />
        <MenuRow icon="📝" title={t('study.homework')} href="/homework" />
        <MenuRow icon="🃏" title={t('study.srs')} href="/srs" />
        <MenuRow icon="❌" title={t('study.wrongAnswers')} href="/wrong-answers" />
        <MenuRow icon="🎤" title={t('ai.speaking')} href="/ai-speaking" />
        <MenuRow icon="✍️" title={t('ai.writing')} href="/ai-writing" />
        <MenuRow icon="🏆" title={t('study.achievements')} href="/achievements" />
        <MenuRow icon="🔔" title={t('profile.notifications')} href="/notifications" />
      </VStack>
    </GameScreen>
  );
}
