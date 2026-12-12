import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GradientButton,
  IconBadge,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors, type GradientName } from '../components/design/theme';
import { Icon, type IconName } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import {
  checkIn,
  feedPet,
  getAchievements,
  getGamificationProfile,
  getLearningHistory,
  getShop,
  redeemReward,
} from '../features/home/api';
import { asArray, asRecord, idOf, pickBool, pickNum, pickStr } from '../lib/normalize';
import { localized, parseProfile } from '../lib/model';

const ACH_ICONS: IconName[] = ['trophy', 'target', 'flame', 'star', 'gem', 'book', 'medal', 'rocket'];
const ACH_GRADIENTS: GradientName[] = ['amber', 'primary', 'orange', 'pink', 'teal', 'violet', 'coral', 'green'];

/** Thành tựu, thú cưng, điểm danh, cửa hàng linh thạch, lịch sử học. */
export default function AchievementsScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const achievements = useQuery({ queryKey: ['ec', 'achievements'], queryFn: getAchievements });
  const history = useQuery({ queryKey: ['ec', 'history'], queryFn: getLearningHistory });
  const profileQ = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const shop = useQuery({ queryKey: ['ec', 'shop'], queryFn: getShop });
  const invalidate = () => void qc.invalidateQueries({ queryKey: ['ec'] });
  const redeem = useMutation({ mutationFn: redeemReward, onSuccess: invalidate });
  const checkInMut = useMutation({ mutationFn: checkIn, onSuccess: invalidate });
  const feedMut = useMutation({ mutationFn: feedPet, onSuccess: invalidate });

  const profile = parseProfile(profileQ.data);
  const pet = profile.pet;
  const items = asArray(achievements.data, 'items', 'achievements');
  const unlockedCount = items.filter((a) => pickBool(a, ['isUnlocked', 'unlocked', 'earned'])).length;
  const shopItems = asArray(shop.data, 'items', 'shopItems');
  const historyRec = asRecord(history.data);
  const days = asArray(historyRec, 'days');

  return (
    <Screen
      title={t('study.achievements')}
      showBack
      testID="achievements-screen"
      refreshing={achievements.isRefetching}
      onRefresh={() => {
        void achievements.refetch();
        void history.refetch();
        void profileQ.refetch();
        void shop.refetch();
      }}
    >
      {/* Thú cưng + điểm danh */}
      <FadeIn>
        <Card gradient="hero" style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={92} mood="love" float accessory="star" />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>
                {pickStr(pet, ['nickname']) || localized(pet, i18n.language, t('home.pet'))}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>
                {t('home.petLevel')} {pickNum(pet, ['petLevel'], 1)} · {t('home.petIntimacy')}{' '}
                {pickNum(pet, ['intimacy'])}%
              </Text>
              <ProgressBar percent={pickNum(pet, ['intimacy'])} height={10} gradient="pink" trackColor="rgba(255,255,255,0.28)" />
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Chip label={`${profile.spiritStones}`} icon="gem" color={colors.gem} filled />
                <Chip label={`${profile.currentStreak}`} icon="flame" color={colors.flame} filled />
                <Chip label={`${unlockedCount}/${items.length}`} icon="trophy" color={colors.amber} filled />
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <GradientButton
                title={profile.checkedInToday ? t('home.checkedIn') : t('home.checkIn')}
                icon="gift"
                gradient="amber"
                disabled={profile.checkedInToday}
                loading={checkInMut.isPending}
                onPress={() => checkInMut.mutate()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <GradientButton
                title={t('home.feedPet')}
                icon="apple"
                gradient="green"
                loading={feedMut.isPending}
                onPress={() => feedMut.mutate()}
              />
            </View>
          </View>
        </Card>
      </FadeIn>

      <SectionHeader title={t('study.achievements')} icon="trophy" />
      <QueryState
        isLoading={achievements.isLoading}
        isError={achievements.isError}
        error={achievements.error}
        isEmpty={!items.length}
        onRetry={() => void achievements.refetch()}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 11 }}>
          {items.map((a, i) => {
            const unlocked = pickBool(a, ['isUnlocked', 'unlocked', 'earned', 'isEarned']);
            const target = pickNum(a, ['targetValue', 'target', 'goal']);
            const progress = pickNum(a, ['progress', 'current']);
            return (
              <Card
                key={idOf(a) || i}
                accent={unlocked ? 'rgba(255,176,32,0.6)' : undefined}
                style={{ flexBasis: '47%', flexGrow: 1, padding: 14, opacity: unlocked ? 1 : 0.82 }}
              >
                <View style={{ alignItems: 'center', gap: 7 }}>
                  <IconBadge
                    icon={unlocked ? ACH_ICONS[i % ACH_ICONS.length] : 'lock'}
                    gradient={unlocked ? ACH_GRADIENTS[i % ACH_GRADIENTS.length] : 'night'}
                    size={54}
                  />
                  <Text style={[textStyles.h3, { textAlign: 'center', fontSize: 14.5 }]} numberOfLines={2}>
                    {localized(a, i18n.language, `${t('study.achievements')} ${i + 1}`)}
                  </Text>
                  {pickStr(a, ['descriptionVi', 'description', 'type', 'category']) ? (
                    <Text style={[textStyles.small, { textAlign: 'center' }]} numberOfLines={2}>
                      {i18n.language.startsWith('en')
                        ? pickStr(a, ['descriptionEn', 'descriptionVi', 'description'])
                        : pickStr(a, ['descriptionVi', 'description'])}
                    </Text>
                  ) : null}
                  {target ? (
                    <>
                      <ProgressBar
                        percent={(progress / target) * 100}
                        height={8}
                        gradient={unlocked ? 'amber' : 'primary'}
                      />
                      <Text style={textStyles.small}>
                        {progress}/{target}
                        {pickNum(a, ['rewardSpiritStones'])
                          ? ` · +${pickNum(a, ['rewardSpiritStones'])} ${t('home.gems')}`
                          : ''}
                      </Text>
                    </>
                  ) : null}
                  {unlocked ? (
                    <Chip label={t('study.achievementsUnlocked')} icon="check" color={colors.green} filled />
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      </QueryState>

      {/* Cửa hàng linh thạch */}
      <SectionHeader title={t('study.shopTitle')} icon="gem" />
      <QueryState
        isLoading={shop.isLoading}
        isError={shop.isError}
        error={shop.error}
        isEmpty={!shopItems.length}
        emptyMessage={t('common.empty')}
        emptyMood="think"
        onRetry={() => void shop.refetch()}
      >
        <View style={{ gap: 11 }}>
          {shopItems.map((item, i) => {
            const price = pickNum(item, ['priceSpiritStones', 'price', 'cost']);
            const owned = pickNum(item, ['ownedQuantity']);
            const equipped = pickBool(item, ['isEquipped']);
            const affordable = profile.spiritStones >= price;
            return (
              <Card key={idOf(item) || i} style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <IconBadge icon="gift" gradient={ACH_GRADIENTS[i % ACH_GRADIENTS.length]} size={50} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={textStyles.h3}>{localized(item, i18n.language, `#${i + 1}`)}</Text>
                    {pickStr(item, ['descriptionVi', 'description']) ? (
                      <Text style={textStyles.muted} numberOfLines={2}>
                        {pickStr(item, ['descriptionVi', 'description'])}
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <Chip label={`${price}`} icon="gem" color={affordable ? colors.gem : colors.coral} />
                      {owned ? <Chip label={`x${owned}`} icon="layers" color={colors.violet} /> : null}
                      {equipped ? <Chip label={t('common.done')} icon="check" color={colors.green} filled /> : null}
                    </View>
                  </View>
                  <GradientButton
                    title={t('study.redeem')}
                    gradient="violet"
                    disabled={!affordable}
                    loading={redeem.isPending}
                    onPress={() => redeem.mutate(idOf(item))}
                    style={{ minWidth: 104 }}
                  />
                </View>
              </Card>
            );
          })}
          {redeem.isSuccess ? (
            <Text style={{ color: colors.green, fontWeight: '900', textAlign: 'center' }}>{t('common.success')}</Text>
          ) : null}
          {redeem.isError ? (
            <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>{t('common.failed')}</Text>
          ) : null}
        </View>
      </QueryState>

      {/* Lịch sử học */}
      <SectionHeader title={t('study.history')} icon="chart" />
      <QueryState
        isLoading={history.isLoading}
        isError={history.isError}
        error={history.error}
        isEmpty={!days.length}
        emptyMessage={t('study.historyEmpty')}
        emptyMood="sleep"
        onRetry={() => void history.refetch()}
      >
        <Card>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip label={`${t('study.activeDays')}: ${pickNum(historyRec, ['activeDays'])}`} icon="flame" color={colors.flame} />
            <Chip label={`${t('study.totalQuestions')}: ${pickNum(historyRec, ['totalQuestions'])}`} icon="target" color={colors.primary} />
          </View>
          {days.slice(-14).reverse().map((day, i) => {
            const answered = pickNum(day, ['questionsAnswered']);
            const correct = pickNum(day, ['correctCount']);
            return (
              <View key={i} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon
                    name={pickBool(day, ['checkedIn']) ? 'check' : 'calendar'}
                    size={16}
                    color={pickBool(day, ['checkedIn']) ? colors.green : colors.faint}
                  />
                  <Text style={[textStyles.muted, { flex: 1 }]}>{pickStr(day, ['date', 'day', 'label'])}</Text>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    {correct}/{answered} · {pickNum(day, ['starsEarned'])} {t('home.stars')}
                  </Text>
                </View>
                <ProgressBar percent={answered ? (correct / answered) * 100 : 0} height={7} gradient="green" />
              </View>
            );
          })}
        </Card>
      </QueryState>
    </Screen>
  );
}
