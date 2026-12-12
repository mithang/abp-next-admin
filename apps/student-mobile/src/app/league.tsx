import { useState } from 'react';
import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { getMyLeague, optInLeague, optOutLeague } from '../features/social/api';
import {
  daysLeftInWeek,
  formatLeagueDate,
  isPromotionRank,
  leagueTierGradient,
  leagueTierName,
  parseLeagueMe,
  xpToPromotionZone,
  type LeagueEntry,
} from '../features/social/league';

const MEDAL_GRADIENTS = ['amber', 'primary', 'orange'] as const;

/** B13 League tuần opt-in: hero hạng/XP, podium, vùng thăng hạng, tham gia/rời. */
export default function LeagueScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [notice, setNotice] = useState<'joined' | 'left' | null>(null);

  const leagueQ = useQuery({ queryKey: ['ec', 'league', 'me'], queryFn: getMyLeague });
  const league = parseLeagueMe(leagueQ.data);
  const tierName = leagueTierName(league, i18n.language) || t('league.title');
  const daysLeft = daysLeftInWeek(league.weekEndDate);
  const xpNeeded = xpToPromotionZone(league);
  const inPromotion =
    league.optedIn && league.myRank != null && isPromotionRank(league.myRank, league.promotionCount);
  const top3 = league.entries.slice(0, 3);
  const rest = league.entries.slice(3);

  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec', 'league'] });
  const join = useMutation({
    mutationFn: optInLeague,
    onSuccess: () => {
      setNotice('joined');
      setConfirmLeave(false);
      invalidate();
    },
  });
  const leave = useMutation({
    mutationFn: optOutLeague,
    onSuccess: () => {
      setNotice('left');
      setConfirmLeave(false);
      invalidate();
    },
  });

  const weekRange =
    league.weekStartDate && league.weekEndDate
      ? t('league.weekRange', {
          start: formatLeagueDate(league.weekStartDate, i18n.language),
          end: formatLeagueDate(league.weekEndDate, i18n.language),
        })
      : '';

  const renderRow = (entry: LeagueEntry) => {
    const promoted = isPromotionRank(entry.rank, league.promotionCount);
    return (
      <View key={`${entry.rank}-${entry.userId || entry.displayName}`} testID={`league-entry-${entry.rank}`}>
        <Card
          accent={entry.isMe ? colors.primary : promoted ? 'rgba(46,213,115,0.65)' : undefined}
          style={{ padding: 13 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text
              style={{
                color: promoted ? colors.green : colors.muted,
                fontWeight: '900',
                fontSize: 16,
                width: 38,
              }}
            >
              #{entry.rank}
            </Text>
            <Avatar name={entry.displayName || '?'} size={42} gradient={entry.isMe ? 'primary' : 'violet'} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={textStyles.h3} numberOfLines={1}>
                {entry.displayName || `#${entry.rank}`}
                {entry.isMe ? ` (${t('social.you')})` : ''}
              </Text>
              {promoted ? (
                <Chip label={t('league.promotionBadge')} icon="rocket" color={colors.green} filled />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="bolt" size={18} color={colors.amber} filled />
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>{entry.weeklyXp}</Text>
              <Text style={textStyles.small}>{t('home.xp')}</Text>
            </View>
          </View>
        </Card>
      </View>
    );
  };

  return (
    <Screen
      title={t('league.title')}
      subtitle={t('league.subtitle')}
      showBack
      testID="league-screen"
      refreshing={leagueQ.isRefetching}
      onRefresh={() => void leagueQ.refetch()}
    >
      <QueryState
        isLoading={leagueQ.isLoading}
        isError={leagueQ.isError}
        error={leagueQ.error}
        onRetry={() => void leagueQ.refetch()}
      >
        {/* Hero: hạng league + XP tuần + hạng của tôi */}
        <FadeIn>
          <View testID="league-hero">
            <Card gradient={leagueTierGradient(league.tier, tierName)} style={{ padding: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Mascot size={88} mood={league.optedIn ? 'cheer' : 'think'} variant="violet" accessory="star" float />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '900', letterSpacing: 1 }}>
                    {t('league.heroKicker')}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Icon name="trophy" size={24} color="#FFFFFF" filled />
                    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 22 }} numberOfLines={1}>
                      {tierName}
                    </Text>
                  </View>
                  {weekRange ? (
                    <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{weekRange}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    <Chip
                      label={`${league.totalParticipants} ${t('league.participants')}`}
                      icon="users"
                      color={colors.teal}
                      filled
                    />
                    {daysLeft != null ? (
                      <Chip
                        label={daysLeft === 0 ? t('league.endsToday') : t('league.daysLeft', { count: daysLeft })}
                        icon="clock"
                        color={colors.coral}
                        filled
                      />
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={styles.heroStat} testID="league-my-xp">
                  <Text style={styles.heroStatLabel}>{t('league.weeklyXp').toUpperCase()}</Text>
                  <Text style={styles.heroStatValue}>
                    {league.optedIn ? league.myWeeklyXp : '—'} {t('home.xp')}
                  </Text>
                </View>
                <View style={styles.heroStat} testID="league-my-rank">
                  <Text style={styles.heroStatLabel}>{t('league.myRank').toUpperCase()}</Text>
                  <Text style={styles.heroStatValue}>
                    {league.optedIn && league.myRank != null ? `#${league.myRank}` : t('league.notRanked')}
                  </Text>
                </View>
              </View>

              {inPromotion ? (
                <View style={styles.heroNote} testID="league-in-promotion">
                  <Icon name="rocket" size={18} color="#FFFFFF" />
                  <Text style={styles.heroNoteText}>{t('league.inPromotion')}</Text>
                </View>
              ) : xpNeeded != null ? (
                <View style={styles.heroNote} testID="league-xp-to-promotion">
                  <Icon name="bolt" size={18} color="#FFFFFF" filled />
                  <Text style={styles.heroNoteText}>{t('league.xpToPromotion', { count: xpNeeded })}</Text>
                </View>
              ) : null}
            </Card>
          </View>
        </FadeIn>

        {notice ? (
          <View
            testID="league-notice"
            style={{ flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="check" size={18} color={colors.green} />
            <Text style={{ color: colors.green, fontWeight: '900', textAlign: 'center' }}>
              {notice === 'joined' ? t('league.joined') : t('league.left')}
            </Text>
          </View>
        ) : null}
        {join.isError || leave.isError ? (
          <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }} testID="league-action-error">
            {t('common.failed')}
          </Text>
        ) : null}

        {/* Chưa tham gia: xem trước + CTA; đã tham gia: rời (xác nhận 2 bước) */}
        {!league.optedIn ? (
          <FadeIn delay={60}>
            <View testID="league-join-card">
              <Card accent="rgba(255,176,32,0.55)">
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <IconBadge icon="trophy" gradient="amber" size={50} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={textStyles.h3}>{t('league.previewTitle')}</Text>
                    <Text style={textStyles.muted}>{t('league.previewDesc')}</Text>
                  </View>
                </View>
                <Text style={textStyles.muted}>{t('league.joinDesc')}</Text>
                <GradientButton
                  title={t('league.join')}
                  icon="rocket"
                  gradient="amber"
                  loading={join.isPending}
                  onPress={() => join.mutate()}
                  testID="league-join"
                />
              </Card>
            </View>
          </FadeIn>
        ) : confirmLeave ? (
          <View testID="league-leave-confirm-card">
            <Card accent="rgba(255,90,118,0.55)">
              <Text style={textStyles.h3}>{t('league.leaveConfirmTitle')}</Text>
              <Text style={textStyles.muted}>{t('league.leaveConfirmDesc')}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <GhostButton title={t('common.cancel')} onPress={() => setConfirmLeave(false)} testID="league-leave-cancel" />
                </View>
                <View style={{ flex: 1 }}>
                  <GradientButton
                    title={t('league.leaveConfirm')}
                    icon="logout"
                    gradient="coral"
                    loading={leave.isPending}
                    onPress={() => leave.mutate()}
                    testID="league-leave-confirm"
                  />
                </View>
              </View>
            </Card>
          </View>
        ) : (
          <GhostButton
            title={t('league.leave')}
            icon="logout"
            danger
            onPress={() => setConfirmLeave(true)}
            testID="league-leave"
          />
        )}

        {/* Vùng thăng hạng */}
        <View testID="league-promotion-zone">
          <Card accent="rgba(46,213,115,0.5)" style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge icon="rocket" gradient="green" size={46} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={textStyles.h3}>
                  {t('league.promotionZone')} · Top {league.promotionCount}
                </Text>
                <Text style={textStyles.muted}>
                  {t('league.promotionDesc', { count: league.promotionCount })}
                </Text>
              </View>
            </View>
          </Card>
        </View>

        <SectionHeader title={t('league.standings')} icon="trophy" />
        {league.entries.length === 0 ? (
          <View testID="league-empty">
            <EmptyState
              message={league.optedIn ? t('league.empty') : t('league.emptyPreview')}
              mood="think"
            />
          </View>
        ) : (
          <View style={{ gap: 12 }} testID="league-standings">
            {/* Podium top 3 */}
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }} testID="league-podium">
              {[top3[1], top3[0], top3[2]].map((entry, slot) => {
                if (!entry) return <View key={slot} style={{ flex: 1 }} />;
                const rank = entry.rank;
                return (
                  <View key={`${rank}-${entry.userId}`} style={{ flex: 1 }} testID={`league-podium-${rank}`}>
                    <Card
                      gradient={rank === 1 ? 'amber' : undefined}
                      accent={entry.isMe ? colors.primary : undefined}
                      style={{ paddingVertical: rank === 1 ? 20 : 14, alignItems: 'center' }}
                    >
                      <View style={{ alignItems: 'center', gap: 6, width: '100%' }}>
                        {rank === 1 ? <Icon name="crown" size={26} color="#FFFFFF" /> : null}
                        <Avatar
                          name={entry.displayName || '?'}
                          size={rank === 1 ? 58 : 46}
                          gradient={MEDAL_GRADIENTS[rank - 1] ?? 'primary'}
                        />
                        <Text
                          style={{
                            color: rank === 1 ? '#FFFFFF' : colors.text,
                            fontWeight: '900',
                            fontSize: 13.5,
                            textAlign: 'center',
                            maxWidth: '100%',
                          }}
                          numberOfLines={1}
                        >
                          {entry.displayName || `#${rank}`}
                          {entry.isMe ? ` (${t('social.you')})` : ''}
                        </Text>
                        <Chip
                          label={`${entry.weeklyXp} ${t('home.xp')}`}
                          icon="bolt"
                          color={rank === 1 ? colors.coral : colors.amber}
                          filled={rank === 1}
                        />
                        {isPromotionRank(rank, league.promotionCount) ? (
                          <Chip label={t('league.promotionBadge')} icon="rocket" color={colors.green} filled />
                        ) : null}
                        <Text style={{ color: rank === 1 ? '#FFFFFF' : colors.faint, fontWeight: '900', fontSize: 17 }}>
                          #{rank}
                        </Text>
                      </View>
                    </Card>
                  </View>
                );
              })}
            </View>

            {rest.map((entry, i) => (
              <View key={`${entry.rank}-${entry.userId || i}`} style={{ gap: 12 }}>
                {renderRow(entry)}
                {entry.rank === league.promotionCount ? (
                  <View style={styles.promotionDivider} testID="league-promotion-divider">
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>
                      {t('league.promotionZone')} · Top {league.promotionCount}
                    </Text>
                    <View style={styles.dividerLine} />
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Cách chơi + thách đấu bạn bè */}
        <SectionHeader title={t('league.howTitle')} icon="sparkles" />
        <Card>
          {[t('league.how1'), t('league.how2', { count: league.promotionCount }), t('league.how3')].map(
            (line, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <IconBadge icon={i === 0 ? 'bolt' : i === 1 ? 'rocket' : 'shield'} gradient={i === 0 ? 'amber' : i === 1 ? 'green' : 'teal'} size={36} />
                <Text style={[textStyles.body, { flex: 1 }]}>{line}</Text>
              </View>
            ),
          )}
        </Card>
        <GradientButton
          title={t('league.challengeFriends')}
          icon="swords"
          gradient="coral"
          onPress={() => router.push('/battle' as never)}
          testID="league-challenge-friends"
        />
      </QueryState>
    </Screen>
  );
}

const styles = {
  heroStat: {
    flex: 1,
    backgroundColor: 'rgba(6,10,24,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 3,
  },
  heroStatLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '900' as const, letterSpacing: 0.8 },
  heroStatValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' as const },
  heroNote: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    backgroundColor: 'rgba(6,10,24,0.42)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroNoteText: { color: '#FFFFFF', fontWeight: '800' as const, fontSize: 13.5, flex: 1 },
  promotionDivider: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  dividerLine: { flex: 1, height: 1.5, backgroundColor: 'rgba(46,213,115,0.55)', borderRadius: 1 },
  dividerText: { color: colors.green, fontWeight: '900' as const, fontSize: 12 },
};
