import { View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GhostButton,
  MenuRow,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  StatPill,
  textStyles,
} from '../../components/design/ui';
import { colors } from '../../components/design/theme';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { LanguageToggle } from '../../components/design/LanguageToggle';
import { useAuthStore } from '../../stores/auth-store';
import { getMyProfile } from '../../features/auth/api';
import { checkIn, feedPet, getGamificationProfile } from '../../features/home/api';
import { pushStatus } from '../../lib/device';
import { pickBool, pickNum, pickStr } from '../../lib/normalize';
import { levelProgress, localized, parseProfile } from '../../lib/model';

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const signOut = useAuthStore((s) => s.signOut);
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['ec', 'my-profile'], queryFn: getMyProfile });
  const game = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const g = parseProfile(game.data);
  const pet = g.pet;
  const push = pushStatus();
  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec'] });
  const checkInMut = useMutation({ mutationFn: checkIn, onSuccess: invalidate });
  const feedMut = useMutation({ mutationFn: feedPet, onSuccess: invalidate });

  const fullName =
    [profile.data?.name, profile.data?.surname].filter(Boolean).join(' ') ||
    profile.data?.userName ||
    g.displayName ||
    t('profile.account');
  const levelName = i18n.language.startsWith('en') ? g.levelNameEn : g.levelNameVi;
  const premium = pickBool(g.membership, ['isPremium']);

  return (
    <Screen
      title={t('profile.title')}
      testID="profile-screen"
      refreshing={profile.isRefetching || game.isRefetching}
      onRefresh={() => {
        void profile.refetch();
        void game.refetch();
      }}
    >
      <QueryState
        isLoading={profile.isLoading && game.isLoading}
        isError={profile.isError && game.isError}
        error={profile.error ?? game.error}
        onRetry={() => {
          void profile.refetch();
          void game.refetch();
        }}
      >
        <FadeIn>
          <Card gradient="hero" style={{ padding: 18 }}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Avatar name={fullName} size={68} gradient="amber" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 20 }} numberOfLines={1}>
                  {fullName}
                </Text>
                {profile.data?.email ? (
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }} numberOfLines={1}>
                    {profile.data.email}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Chip label={`${t('home.level')} ${g.level}/12`} icon="medal" color={colors.amber} filled />
                  {levelName ? <Chip label={levelName} icon="crown" color={colors.violet} filled /> : null}
                  {premium ? (
                    <Chip label={t('tuition.premium')} icon="crown" color={colors.pink} filled />
                  ) : null}
                </View>
              </View>
              <Mascot size={72} mood="happy" accessory="star" float />
            </View>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '800' }}>
                  {g.experiencePoints} {t('home.xp')} · {g.totalStars}/{g.nextLevelRequiredStars || g.totalStars}{' '}
                  {t('home.stars')}
                </Text>
                <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>
                  {levelProgress(g)}% {t('home.toNextLevel')}
                </Text>
              </View>
              <ProgressBar percent={levelProgress(g)} height={11} gradient="amber" trackColor="rgba(255,255,255,0.28)" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <StatPill icon="flame" color={colors.flame} value={`${g.currentStreak}`} label={t('home.streak')} />
              <StatPill icon="star" color={colors.star} value={`${g.totalStars}`} label={t('home.stars')} />
              <StatPill icon="gem" color={colors.gem} value={`${g.spiritStones}`} label={t('home.gems')} />
              <StatPill
                icon="heart"
                color={colors.heart}
                value={g.unlimitedHearts ? '∞' : `${g.hearts}/${g.maxHearts}`}
                label={t('home.hearts')}
              />
            </View>
          </Card>
        </FadeIn>
      </QueryState>

      {/* Thú cưng + điểm danh */}
      <FadeIn delay={70}>
        <Card>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={76} mood="love" variant="teal" />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={textStyles.h3}>
                {t('study.petTitle')}: {pickStr(pet, ['nickname']) || localized(pet, i18n.language, t('home.pet'))}
              </Text>
              <Text style={textStyles.muted}>
                {t('home.petLevel')} {pickNum(pet, ['petLevel'], 1)} · {t('home.petIntimacy')}{' '}
                {pickNum(pet, ['intimacy'])}%
              </Text>
              <ProgressBar percent={pickNum(pet, ['intimacy'])} height={9} gradient="pink" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <GhostButton
                title={g.checkedInToday ? t('home.checkedIn') : t('home.checkIn')}
                icon="gift"
                disabled={g.checkedInToday}
                loading={checkInMut.isPending}
                onPress={() => checkInMut.mutate()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <GhostButton
                title={t('home.feedPet')}
                icon="apple"
                loading={feedMut.isPending}
                onPress={() => feedMut.mutate()}
              />
            </View>
          </View>
        </Card>
      </FadeIn>

      <SectionHeader title={t('profile.myLearning')} icon="book" />
      <MenuRow icon="book" gradient="violet" title={t('stories.title')} subtitle={t('stories.homeSubtitle')} onPress={() => router.push('/stories' as never)} testID="profile-stories" />
      <MenuRow icon="chart" gradient="primary" title={t('study.masteryTitle')} subtitle={t('study.weakestSkills')} onPress={() => router.push('/mastery' as never)} />
      <MenuRow icon="trophy" gradient="amber" title={t('study.achievements')} subtitle={t('study.history')} onPress={() => router.push('/achievements' as never)} />
      <MenuRow icon="target" gradient="teal" title={t('study.placement')} subtitle={t('study.placementDesc')} onPress={() => router.push('/placement' as never)} />
      <MenuRow icon="notebook" gradient="coral" title={t('study.wrongAnswers')} badge={g.wrongAnswersDue ? `${g.wrongAnswersDue}` : undefined} onPress={() => router.push('/wrong-answers' as never)} />

      <SectionHeader title={t('profile.parentSection')} icon="users" />
      <MenuRow icon="users" gradient="teal" title={t('social.family')} subtitle={t('social.familySubtitle')} onPress={() => router.push('/family' as never)} />
      <MenuRow icon="shield" gradient="violet" title={t('social.parentTitle')} subtitle={t('social.parentReports')} onPress={() => router.push('/parent' as never)} />
      <MenuRow icon="swords" gradient="coral" title={t('social.battle')} subtitle={t('social.leaderboard')} onPress={() => router.push('/battle' as never)} />
      <MenuRow icon="trophy" gradient="violet" title={t('league.entryTitle')} subtitle={t('league.entryDesc')} onPress={() => router.push('/league' as never)} testID="profile-league" />
      <MenuRow icon="gift" gradient="pink" title={t('referral.entryTitle')} subtitle={t('referral.entryDesc')} onPress={() => router.push('/referral' as never)} testID="profile-referral" />

      <SectionHeader title={t('profile.accountSection')} icon="user" />
      <MenuRow icon="wallet" gradient="amber" title={t('tuition.title')} subtitle={t('tuition.debt')} onPress={() => router.push('/tuition' as never)} />
      <MenuRow icon="crown" gradient="pink" title={t('tuition.membership')} subtitle={premium ? t('tuition.premium') : t('tuition.free')} onPress={() => router.push('/membership' as never)} />
      <MenuRow icon="bell" gradient="primary" title={t('profile.notifications')} onPress={() => router.push('/notifications' as never)} />

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="globe" size={24} color={colors.primary} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={textStyles.h3}>{t('common.language')}</Text>
            <Text style={textStyles.muted}>{t('profile.editLanguage')}</Text>
          </View>
          <LanguageToggle />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="bell" size={22} color={colors.amber} />
          <Text style={[textStyles.body, { flex: 1 }]}>{t('profile.pushStatus')}</Text>
          <Text style={textStyles.muted}>
            {push === 'ready'
              ? t('profile.pushReady')
              : push === 'unsupported-web'
                ? t('profile.pushWeb')
                : t('profile.pushNotConfigured')}
          </Text>
        </View>
      </Card>

      <GhostButton
        title={t('auth.logout')}
        icon="logout"
        danger
        onPress={() => void signOut()}
        testID="logout-button"
      />
    </Screen>
  );
}
