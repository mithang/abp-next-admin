import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  MenuRow,
  ProgressBar,
  ProgressRing,
  QueryState,
  Screen,
  SectionHeader,
  StatPill,
  textStyles,
} from '../../components/design/ui';
import { colors, radius } from '../../components/design/theme';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { LanguageToggle } from '../../components/design/LanguageToggle';
import { useAuthStore } from '../../stores/auth-store';
import {
  checkIn,
  claimDailyChallenge,
  feedPet,
  getDailyChallenge,
  getGamificationProfile,
  getStudentDashboard,
} from '../../features/home/api';
import { getLearningPath, getWeakness } from '../../features/learning/api';
import { RENEWALS_QUERY_KEY, RenewalBanner } from '../../features/finance/RenewalCards';
import { DailyStoryHomeCard } from '../../features/stories/StoryCards';
import { asArray, asRecord, formatDate, pickBool, pickNum, pickStr } from '../../lib/normalize';
import { GAMES, currentChapter, levelProgress, localized, parsePath, parseProfile } from '../../lib/model';

/** Trung tâm học tập: chào + thú cưng + mục tiêu ngày + tiếp tục học + nhiệm vụ + game + xã hội. */
export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const userName = useAuthStore((s) => s.userName);
  const qc = useQueryClient();

  const dashboard = useQuery({ queryKey: ['ec', 'dashboard'], queryFn: getStudentDashboard });
  const profileQ = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const pathQ = useQuery({ queryKey: ['ec', 'path'], queryFn: getLearningPath });
  const weaknessQ = useQuery({ queryKey: ['ec', 'weakness'], queryFn: getWeakness });
  const challengeQ = useQuery({ queryKey: ['ec', 'daily-challenge'], queryFn: getDailyChallenge });

  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec'] });
  const checkInMut = useMutation({ mutationFn: checkIn, onSuccess: invalidate });
  const feedMut = useMutation({ mutationFn: feedPet, onSuccess: invalidate });
  const claimMut = useMutation({ mutationFn: claimDailyChallenge, onSuccess: invalidate });

  const profile = parseProfile(profileQ.data);
  const pet = profile.pet;
  const petName =
    pickStr(pet, ['nickname']) ||
    localized(pet, i18n.language) ||
    t('home.pet');
  const intimacy = pickNum(pet, ['intimacy']);
  const petLevel = pickNum(pet, ['petLevel'], 1);

  const stages = parsePath(pathQ.data);
  const current = currentChapter(stages);
  const weakness = asRecord(weaknessQ.data);
  const suggested = asArray(weakness, 'suggestedTasks');
  const wrongDue = pickNum(weakness, ['wrongAnswersDue']) || profile.wrongAnswersDue;
  const challenge = asRecord(challengeQ.data);
  const challengeTarget = pickNum(challenge, ['targetCorrectCount']);
  const challengeDone = pickNum(challenge, ['correctCount']);
  const challengePercent = challengeTarget ? (challengeDone / challengeTarget) * 100 : 0;
  const dash = asRecord(dashboard.data);
  const upcoming = asArray(dash, 'upcomingSessions')[0];

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t('home.greetingMorning') : hour < 18 ? t('home.greetingAfternoon') : t('home.greetingEvening');
  const displayName = profile.displayName || userName || '';
  const goalPercent = challengeTarget ? challengePercent : levelProgress(profile);

  const goSuggested = (kind: string, refId: string) => {
    if (kind === 'chapter' && refId) {
      router.push({ pathname: '/chapter/[id]', params: { id: refId } } as never);
    } else if (kind === 'game') router.push('/(tabs)/games' as never);
    else if (kind === 'wrong-answers') router.push('/wrong-answers' as never);
    else if (kind === 'check-in') checkInMut.mutate();
    else router.push('/(tabs)/path' as never);
  };

  return (
    <Screen
      testID="home-screen"
      refreshing={dashboard.isRefetching || profileQ.isRefetching}
      onRefresh={() => {
        void dashboard.refetch();
        void profileQ.refetch();
        void pathQ.refetch();
        void weaknessQ.refetch();
        void challengeQ.refetch();
        void qc.invalidateQueries({ queryKey: RENEWALS_QUERY_KEY });
      }}
    >
      {/* Chào + thông báo + ngôn ngữ */}
      <FadeIn>
        <View style={styles.topRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={textStyles.muted}>
              {greeting} · {t('home.keepStreak')}
            </Text>
            <Text style={textStyles.h1} numberOfLines={1}>
              {displayName || t('app.name')}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/notifications' as never)}
            accessibilityRole="button"
            accessibilityLabel={t('profile.notifications')}
            style={({ pressed }) => [styles.bellBtn, pressed && { opacity: 0.75 }]}
          >
            <Icon name="bell" size={22} color={colors.text} />
            <View style={styles.bellDot} />
          </Pressable>
          <LanguageToggle />
        </View>
      </FadeIn>

      {/* Chỉ số gamification */}
      <FadeIn delay={50}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <StatPill icon="flame" color={colors.flame} value={`${profile.currentStreak}`} label={t('home.streak')} />
          <StatPill
            icon="heart"
            color={colors.heart}
            value={profile.unlimitedHearts ? '∞' : `${profile.hearts}/${profile.maxHearts}`}
            label={t('home.hearts')}
          />
          <StatPill icon="gem" color={colors.gem} value={`${profile.spiritStones}`} label={t('home.gems')} />
          <StatPill icon="star" color={colors.star} value={`${profile.totalStars}`} label={t('home.stars')} />
          <StatPill icon="bolt" color={colors.amber} value={`${profile.experiencePoints}`} label={t('home.xp')} />
        </ScrollView>
      </FadeIn>

      <QueryState
        isLoading={profileQ.isLoading && dashboard.isLoading}
        isError={profileQ.isError && dashboard.isError}
        error={profileQ.error ?? dashboard.error}
        onRetry={() => {
          void profileQ.refetch();
          void dashboard.refetch();
        }}
      >
        {/* Hero: thú cưng + mục tiêu ngày + CTA tiếp tục học */}
        <FadeIn delay={90}>
          <Card gradient="hero" style={{ padding: 18 }}>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Mascot size={104} mood={profile.checkedInToday ? 'cheer' : 'happy'} float accessory="star" />
                <Chip label={`${petName} · Lv.${petLevel}`} icon="paw" color={colors.teal} filled />
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <ProgressRing percent={goalPercent} size={66} stroke={8} color={colors.amber}>
                    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15 }}>
                      {Math.round(goalPercent)}%
                    </Text>
                  </ProgressRing>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15.5 }}>
                      {t('home.dailyGoal')}
                    </Text>
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12.5, lineHeight: 17 }}>
                      {challengeTarget
                        ? `${localized(challenge, i18n.language)} · ${challengeDone}/${challengeTarget}`
                        : `${t('home.level')} ${profile.level}/12 · ${profile.totalStars}/${profile.nextLevelRequiredStars || profile.totalStars} ${t('home.stars')}`}
                    </Text>
                  </View>
                </View>
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                    <Text style={styles.heroLabel}>{t('home.petIntimacy')}</Text>
                    <Text style={styles.heroLabel}>{intimacy}%</Text>
                  </View>
                  <ProgressBar percent={intimacy} height={9} gradient="pink" trackColor="rgba(255,255,255,0.25)" />
                </View>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12.5 }}>
                  {i18n.language.startsWith('en') ? profile.levelNameEn : profile.levelNameVi}
                  {profile.secondsToNextHeart && !profile.unlimitedHearts
                    ? ` · ${t('home.nextHeartIn')} ${Math.ceil(profile.secondsToNextHeart / 60)} ${t('common.minutes')}`
                    : ''}
                </Text>
              </View>
            </View>

            {current ? (
              <View style={styles.continueBox}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.heroLabel}>{t('path.currentChapter').toUpperCase()}</Text>
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }} numberOfLines={2}>
                    {localized(current.chapter.raw, i18n.language)}
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12.5 }}>
                    {localized(current.unit.raw, i18n.language)}
                    {current.chapter.questionCount
                      ? ` · ${current.chapter.questionCount} ${t('path.questions')}`
                      : ''}
                    {current.chapter.rewardStones
                      ? ` · +${current.chapter.rewardStones} ${t('home.gems')}`
                      : ''}
                  </Text>
                </View>
                <GradientButton
                  title={t('home.continueLearning')}
                  icon="play"
                  gradient="amber"
                  onPress={() =>
                    router.push({
                      pathname: '/chapter/[id]',
                      params: { id: current.chapter.id, title: localized(current.chapter.raw, i18n.language) },
                    } as never)
                  }
                  testID="continue-learning"
                />
              </View>
            ) : (
              <GradientButton
                title={t('home.startLearning')}
                icon="play"
                gradient="amber"
                onPress={() => router.push('/(tabs)/path' as never)}
                testID="continue-learning"
              />
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <GhostButton
                  title={profile.checkedInToday ? t('home.checkedIn') : t('home.checkIn')}
                  icon="gift"
                  disabled={profile.checkedInToday}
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
            {checkInMut.isError || feedMut.isError ? (
              <Text style={{ color: '#FECDD3', fontWeight: '700' }}>{t('common.failed')}</Text>
            ) : null}
          </Card>
        </FadeIn>
      </QueryState>

      {/* Thử thách hằng ngày */}
      {challengeTarget > 0 ? (
        <FadeIn delay={120}>
          <Card accent="rgba(255,176,32,0.5)">
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <IconBadge icon="target" gradient="amber" size={50} />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={textStyles.h3}>{t('home.dailyChallenge')}</Text>
                <Text style={textStyles.muted}>{localized(challenge, i18n.language)}</Text>
                <ProgressBar percent={challengePercent} gradient="amber" />
                <Text style={textStyles.small}>
                  {challengeDone}/{challengeTarget} · +{pickNum(challenge, ['rewardSpiritStones'])} {t('home.gems')}
                </Text>
              </View>
            </View>
            {pickBool(challenge, ['isCompleted']) && !pickBool(challenge, ['isRewardClaimed']) ? (
              <GradientButton
                title={t('common.claim')}
                icon="gift"
                gradient="amber"
                loading={claimMut.isPending}
                onPress={() => claimMut.mutate()}
              />
            ) : pickBool(challenge, ['isRewardClaimed']) ? (
              <Chip label={t('common.claimed')} icon="check" color={colors.green} filled />
            ) : null}
          </Card>
        </FadeIn>
      ) : null}

      {/* Sổ câu sai đến hạn */}
      {wrongDue > 0 ? (
        <FadeIn delay={140}>
          <Card
            gradient="coral"
            onPress={() => router.push('/wrong-answers' as never)}
            accessibilityLabel={t('home.wrongDueTitle')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
              <Mascot size={58} mood="think" variant="pink" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16.5 }}>
                  {t('home.wrongDueTitle')}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5 }}>
                  {wrongDue} {t('home.wrongDue')}
                </Text>
              </View>
              <Icon name="chevronRight" size={24} color="#FFFFFF" />
            </View>
          </Card>
        </FadeIn>
      ) : null}

      {/* Banner nhắc gia hạn/tái đăng ký (tự ẩn khi không có) */}
      <RenewalBanner />

      {/* Truyện tương tác hôm nay (B12) */}
      <SectionHeader
        title={t('stories.title')}
        icon="book"
        actionLabel={t('common.seeAll')}
        onAction={() => router.push('/stories' as never)}
      />
      <FadeIn delay={150}>
        <DailyStoryHomeCard />
      </FadeIn>

      {/* Nhiệm vụ / gợi ý hôm nay */}
      <SectionHeader title={t('home.todayTasks')} icon="flag" />
      {suggested.length ? (
        suggested.slice(0, 4).map((task, i) => {
          const kind = pickStr(task, ['kind']);
          const icon = kind === 'game' ? 'gamepad' : kind === 'wrong-answers' ? 'notebook' : kind === 'check-in' ? 'gift' : 'map';
          const gradient = kind === 'game' ? 'violet' : kind === 'wrong-answers' ? 'coral' : kind === 'check-in' ? 'amber' : 'primary';
          return (
            <FadeIn key={i} delay={i * 50}>
              <MenuRow
                icon={icon}
                gradient={gradient}
                title={localized(task, i18n.language, `${t('home.todayTasks')} ${i + 1}`)}
                subtitle={t('home.focusTitle')}
                onPress={() => goSuggested(kind, pickStr(task, ['referenceId']))}
              />
            </FadeIn>
          );
        })
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Mascot size={56} mood="happy" />
            <Text style={[textStyles.body, { flex: 1 }]}>{t('home.noTasks')}</Text>
          </View>
        </Card>
      )}

      {/* 5 trò chơi */}
      <SectionHeader
        title={t('home.gamesTitle')}
        icon="gamepad"
        actionLabel={t('common.seeAll')}
        onAction={() => router.push('/(tabs)/games' as never)}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
        {GAMES.map((g) => (
          <Pressable
            key={g.type}
            onPress={() => router.push({ pathname: '/game/[type]', params: { type: g.type } } as never)}
            accessibilityRole="button"
            accessibilityLabel={t(g.titleKey)}
            testID={`home-game-${g.type}`}
            style={({ pressed }) => [styles.gameTile, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <IconBadge icon={g.icon} gradient={g.gradient} size={54} />
            <Text style={styles.gameTitle} numberOfLines={2}>{t(g.titleKey)}</Text>
            <Text style={styles.gameDesc} numberOfLines={2}>{t(g.descKey)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Luyện nhanh */}
      <SectionHeader title={t('home.quickTitle')} icon="bolt" />
      <View style={styles.quickGrid}>
        {(
          [
            { icon: 'cards', gradient: 'violet', title: t('study.srs'), href: '/srs' },
            { icon: 'notebook', gradient: 'orange', title: t('study.homework'), href: '/homework' },
            { icon: 'mic', gradient: 'pink', title: t('ai.speaking'), href: '/ai-speaking' },
            { icon: 'pen', gradient: 'teal', title: t('ai.writing'), href: '/ai-writing' },
            { icon: 'target', gradient: 'amber', title: t('study.placement'), href: '/placement' },
            { icon: 'chart', gradient: 'primary', title: t('study.masteryTitle'), href: '/mastery' },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.href}
            onPress={() => router.push(item.href as never)}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            style={({ pressed }) => [styles.quickTile, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <IconBadge icon={item.icon} gradient={item.gradient} size={46} />
            <Text style={styles.quickTitle} numberOfLines={2}>{item.title}</Text>
          </Pressable>
        ))}
      </View>

      {/* Đấu bạn bè + nhóm gia đình */}
      <SectionHeader title={t('home.socialTitle')} icon="users" />
      <Card
        gradient="violet"
        onPress={() => router.push('/league' as never)}
        accessibilityLabel={t('league.entryTitle')}
        testID="home-league"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <IconBadge icon="trophy" gradient="amber" size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>{t('league.entryTitle')}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 18 }}>
              {t('league.entryDesc')}
            </Text>
          </View>
          <Mascot size={56} mood="cheer" variant="violet" accessory="star" />
          <Icon name="chevronRight" size={24} color="#FFFFFF" />
        </View>
      </Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card
          gradient="coral"
          onPress={() => router.push('/battle' as never)}
          accessibilityLabel={t('social.battle')}
          style={{ flex: 1 }}
        >
          <IconBadge icon="swords" gradient="orange" size={48} />
          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }}>{t('social.battle')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 12.5, lineHeight: 17 }}>
            {t('games.battleDesc')}
          </Text>
        </Card>
        <Card
          gradient="teal"
          onPress={() => router.push('/family' as never)}
          accessibilityLabel={t('social.family')}
          style={{ flex: 1 }}
        >
          <IconBadge icon="users" gradient="green" size={48} />
          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16 }}>{t('social.family')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 12.5, lineHeight: 17 }}>
            {t('games.familyDesc')}
          </Text>
        </Card>
      </View>

      <Card
        gradient="pink"
        onPress={() => router.push('/referral' as never)}
        accessibilityLabel={t('referral.entryTitle')}
        testID="home-referral"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <IconBadge icon="gift" gradient="amber" size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>{t('referral.entryTitle')}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 18 }}>
              {t('referral.entryDesc')}
            </Text>
          </View>
          <Mascot size={56} mood="cheer" variant="pink" accessory="star" />
          <Icon name="chevronRight" size={24} color="#FFFFFF" />
        </View>
      </Card>

      {/* Buổi học sắp tới */}
      <SectionHeader
        title={t('home.upcomingClass')}
        icon="calendar"
        actionLabel={t('common.seeAll')}
        onAction={() => router.push('/(tabs)/schedule' as never)}
      />
      {upcoming ? (
        <MenuRow
          icon="calendar"
          gradient="primary"
          title={pickStr(upcoming, ['topic', 'className', 'title'], t('home.upcomingClass'))}
          subtitle={formatDate(pickStr(upcoming, ['date', 'startTime', 'startsAt']), i18n.language)}
          onPress={() => router.push('/(tabs)/schedule' as never)}
        />
      ) : (
        <Card>
          <Text style={textStyles.muted}>{t('home.noUpcomingClass')}</Text>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bellBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.coral,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 },
  continueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(6,10,24,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.lg,
    padding: 14,
  },
  gameTile: {
    width: 148,
    minHeight: 148,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    padding: 15,
    gap: 8,
  },
  gameTitle: { color: colors.text, fontWeight: '900', fontSize: 15, lineHeight: 19 },
  gameDesc: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  quickTile: {
    flexBasis: '31%',
    flexGrow: 1,
    minHeight: 104,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    padding: 13,
    gap: 9,
  },
  quickTitle: { color: colors.text, fontWeight: '800', fontSize: 13, lineHeight: 17 },
});
