import { useQuery } from '@tanstack/react-query';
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
  QueryState,
  SectionTitle,
  StatPill,
  StatRow,
} from '../../components/game-ui';
import { AppButton } from '../../components/ui/AppButton';
import { useAuthStore } from '../../stores/auth-store';
import { getMyProfile } from '../../features/auth/api';
import { getGamificationProfile } from '../../features/home/api';
import { pushStatus } from '../../lib/device';
import { asRecord, pickNum, pickStr } from '../../lib/normalize';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const signOut = useAuthStore((s) => s.signOut);
  const profile = useQuery({ queryKey: ['ec', 'my-profile'], queryFn: getMyProfile });
  const game = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const g = asRecord(game.data);
  const pet = asRecord(g.pet);
  const push = pushStatus();

  return (
    <GameScreen title={`👤 ${t('profile.title')}`} testID="profile-screen">
      <QueryState
        isLoading={profile.isLoading}
        isError={profile.isError}
        error={profile.error}
        onRetry={() => void profile.refetch()}
      >
        <GameCard accent="#8B5CF6">
          <Mascot emoji={pickStr(pet, ['emoji', 'icon'], '🦊')} size={56} />
          <Heading size="md" className="text-center">
            {[profile.data?.name, profile.data?.surname].filter(Boolean).join(' ') ||
              profile.data?.userName ||
              t('profile.account')}
          </Heading>
          {profile.data?.email ? (
            <Text className="text-center text-muted-foreground">{profile.data.email}</Text>
          ) : null}
          <StatRow>
            <StatPill icon="🏅" value={`${pickNum(g, ['level', 'currentLevel'], 1)}/12`} label={t('home.level')} />
            <StatPill icon="⭐" value={String(pickNum(g, ['stars', 'totalStars']))} label={t('home.stars')} />
            <StatPill icon="🔥" value={String(pickNum(g, ['streak', 'streakDays']))} label={t('home.streak')} />
          </StatRow>
        </GameCard>
      </QueryState>

      <SectionTitle>🌐 {t('common.language')}</SectionTitle>
      <GameCard>
        <LanguageToggle />
        <Text className="text-sm text-muted-foreground">
          {t('common.vietnamese')} / {t('common.english')}
        </Text>
      </GameCard>

      <VStack space="sm">
        <MenuRow icon="💰" title={t('tuition.title')} href="/tuition" />
        <MenuRow icon="👑" title={t('tuition.membership')} href="/membership" />
        <MenuRow icon="👨‍👩‍👧" title={t('social.family')} href="/family" />
        <MenuRow icon="⚔️" title={t('social.battle')} href="/battle" />
        <MenuRow icon="🎯" title={t('study.placement')} href="/placement" />
        <MenuRow icon="🏆" title={t('study.achievements')} href="/achievements" />
        <MenuRow icon="🔔" title={t('profile.notifications')} href="/notifications" />
      </VStack>

      <GameCard>
        <Text className="font-semibold">🔔 {t('profile.pushStatus')}</Text>
        <Text className="text-muted-foreground">
          {push === 'ready'
            ? t('profile.pushReady')
            : push === 'unsupported-web'
              ? t('profile.pushWeb')
              : t('profile.pushNotConfigured')}
        </Text>
      </GameCard>

      <AppButton title={`🚪 ${t('auth.logout')}`} action="negative" onPress={() => void signOut()} testID="logout-button" />
    </GameScreen>
  );
}
