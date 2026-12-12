import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GradientButton,
  IconBadge,
  MenuRow,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon, type IconName } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { getTuitionPackages, purchaseMembership } from '../features/finance/api';
import { RENEWALS_QUERY_KEY, RenewalReminderSection } from '../features/finance/RenewalCards';
import { getMembershipBenefits } from '../features/home/api';
import { asArray, asRecord, formatDate, formatMoney, idOf, pickBool, pickNum, pickStr, titleOf } from '../lib/normalize';

/** Hội viên: quyền lợi hiện tại + gói học phí đăng ký (hóa đơn + VietQR từ backend). */
export default function MembershipScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const benefitsQ = useQuery({ queryKey: ['ec', 'membership-benefits'], queryFn: getMembershipBenefits });
  const packagesQ = useQuery({ queryKey: ['ec', 'tuition-packages'], queryFn: getTuitionPackages });
  const purchase = useMutation({
    mutationFn: purchaseMembership,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['ec'] }),
  });
  const benefits = asRecord(benefitsQ.data);
  const premium = pickBool(benefits, ['isPremium']);
  const plans = asArray(packagesQ.data, 'items', 'packages', 'plans');
  const purchaseResult = asRecord(purchase.data);
  const invoice = asRecord(purchaseResult.invoice);

  const benefitRows: { icon: IconName; label: string; active: boolean }[] = [
    { icon: 'heart', label: t('tuition.unlimitedHearts'), active: pickBool(benefits, ['unlimitedHearts']) },
    { icon: 'shield', label: t('tuition.noAds'), active: pickBool(benefits, ['noAds']) },
    { icon: 'users', label: t('tuition.sharedFamily'), active: pickBool(benefits, ['isSharedFromFamily']) },
  ];

  return (
    <Screen
      title={t('tuition.membership')}
      showBack
      testID="membership-screen"
      refreshing={packagesQ.isRefetching}
      onRefresh={() => {
        void benefitsQ.refetch();
        void packagesQ.refetch();
        void qc.invalidateQueries({ queryKey: RENEWALS_QUERY_KEY });
      }}
    >
      <FadeIn>
        <Card gradient={premium ? 'pink' : 'violet'} style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={84} mood={premium ? 'love' : 'happy'} variant={premium ? 'pink' : 'violet'} accessory="crown" float />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontWeight: '800', fontSize: 13 }}>
                {t('tuition.currentMembership').toUpperCase()}
              </Text>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 24 }}>
                {premium ? t('tuition.premium') : t('tuition.free')}
              </Text>
              {pickStr(benefits, ['endsAt', 'expiresAt']) ? (
                <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13 }}>
                  {t('tuition.expires')}: {formatDate(pickStr(benefits, ['endsAt', 'expiresAt']), i18n.language)}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ gap: 9 }}>
            {benefitRows.map((row) => (
              <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: row.active ? 'rgba(255,255,255,0.28)' : 'rgba(6,10,24,0.35)',
                  }}
                >
                  <Icon name={row.icon} size={18} color="#FFFFFF" />
                </View>
                <Text style={{ color: '#FFFFFF', fontWeight: '800', flex: 1 }}>{row.label}</Text>
                <Icon name={row.active ? 'check' : 'lock'} size={18} color="#FFFFFF" />
              </View>
            ))}
          </View>
        </Card>
      </FadeIn>

      {/* Nhắc gia hạn gói/lớp sắp hết hạn (tự ẩn khi không có) */}
      <RenewalReminderSection context="membership" />

      <MenuRow
        icon="gift"
        gradient="pink"
        title={t('referral.entryTitle')}
        subtitle={t('referral.entryDesc')}
        onPress={() => router.push('/referral' as never)}
        testID="membership-referral"
      />

      <SectionHeader title={t('tuition.plans')} icon="crown" />
      <QueryState
        isLoading={packagesQ.isLoading}
        isError={packagesQ.isError}
        error={packagesQ.error}
        isEmpty={!plans.length}
        emptyMessage={t('tuition.membershipEmpty')}
        emptyMood="think"
        onRetry={() => void packagesQ.refetch()}
      >
        <View style={{ gap: 13 }}>
          {plans.map((plan, i) => {
            const price = pickNum(plan, ['price', 'amount', 'fee']);
            const days = pickNum(plan, ['durationDays', 'days']);
            const sessions = pickNum(plan, ['sessionCount', 'sessions']);
            const planName = titleOf(plan, `${t('tuition.membership')} ${i + 1}`);
            return (
              <FadeIn key={idOf(plan) || i} delay={i * 50}>
                <Card accent={i === 0 ? 'rgba(255,176,32,0.6)' : undefined}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <IconBadge icon="crown" gradient={i === 0 ? 'amber' : 'violet'} size={52} />
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={textStyles.h3}>{planName}</Text>
                      {pickStr(plan, ['description', 'type', 'scope']) ? (
                        <Text style={textStyles.muted}>{pickStr(plan, ['description', 'type', 'scope'])}</Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {sessions ? <Chip label={`${sessions} ${t('tuition.sessions')}`} icon="calendar" color={colors.primary} /> : null}
                        {days ? <Chip label={`${days} ${t('tuition.days')}`} icon="clock" color={colors.teal} /> : null}
                        {pickStr(plan, ['type']) ? <Chip label={pickStr(plan, ['type'])} color={colors.violet} /> : null}
                      </View>
                    </View>
                  </View>
                  <Text style={{ color: colors.text, fontWeight: '900', fontSize: 23 }}>
                    {formatMoney(price, i18n.language)}
                    {days ? (
                      <Text style={{ color: colors.muted, fontSize: 13.5, fontWeight: '700' }}>
                        {' '}/ {days} {t('tuition.days')}
                      </Text>
                    ) : null}
                  </Text>
                  <GradientButton
                    title={t('tuition.buy')}
                    icon="crown"
                    gradient={i === 0 ? 'amber' : 'violet'}
                    loading={purchase.isPending}
                    onPress={() =>
                      purchase.mutate({
                        planName,
                        type: pickStr(plan, ['type'], 'Individual'),
                        price,
                        durationDays: days || 365,
                      })
                    }
                  />
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>

      {purchase.isSuccess ? (
        <Card accent="rgba(46,213,115,0.55)">
          <View style={{ flexDirection: 'row', gap: 11, alignItems: 'center' }}>
            <Mascot size={56} mood="cheer" variant="teal" />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={textStyles.h3}>{t('common.success')}</Text>
              <Text style={textStyles.muted}>
                {pickStr(invoice, ['code'])
                  ? `${t('tuition.invoices')}: ${pickStr(invoice, ['code'])} · ${formatMoney(pickNum(invoice, ['amount']), i18n.language)}`
                  : t('tuition.payNow')}
              </Text>
            </View>
          </View>
        </Card>
      ) : null}
      {purchase.isError ? (
        <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>{t('common.failed')}</Text>
      ) : null}
    </Screen>
  );
}
