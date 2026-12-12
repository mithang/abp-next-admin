import { useEffect, useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { Icon, type IconName } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import { applyReferral, getMyReferral } from '../features/social/api';
import {
  buildApplyBody,
  formatReferralDate,
  localizedShareText,
  parseReferralApplyResult,
  parseReferralMe,
  validateReferralForm,
  type ReferralEntry,
  type ReferralFormError,
  type ReferralStatus,
} from '../features/social/referral';

const STATUS_META: Record<
  ReferralStatus,
  { icon: IconName; color: string; labelKey: string; gradient: 'amber' | 'green' | 'coral' | 'teal' }
> = {
  Pending: { icon: 'clock', color: colors.amber, labelKey: 'referral.statusPending', gradient: 'amber' },
  Rewarded: { icon: 'gem', color: colors.green, labelKey: 'referral.statusRewarded', gradient: 'green' },
  Rejected: { icon: 'x', color: colors.coral, labelKey: 'referral.statusRejected', gradient: 'coral' },
  Unknown: { icon: 'refresh', color: colors.teal, labelKey: 'referral.statusUnknown', gradient: 'teal' },
};

/** B14 Giới thiệu bạn bè: mã + chia sẻ, KPI, form gửi lead, danh sách + thưởng. */
export default function ReferralScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const codeEdited = useRef(false);
  const [referredName, setReferredName] = useState('');
  const [referredPhone, setReferredPhone] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<ReferralFormError>(null);
  const [notice, setNotice] = useState<'copied' | 'sent' | 'already' | null>(null);

  const referralQ = useQuery({ queryKey: ['ec', 'referral', 'me'], queryFn: getMyReferral });
  const me = parseReferralMe(referralQ.data);

  // Prefill mã của mình vào form (vẫn sửa được); không ghi đè khi user đã gõ.
  useEffect(() => {
    if (me.code && !codeEdited.current) setCode(me.code);
  }, [me.code]);

  const apply = useMutation({
    mutationFn: applyReferral,
    onSuccess: (data) => {
      const result = parseReferralApplyResult(data);
      setNotice(result.alreadyExisted ? 'already' : 'sent');
      setFormError(null);
      setReferredName('');
      setReferredPhone('');
      setNote('');
      void qc.invalidateQueries({ queryKey: ['ec', 'referral'] });
    },
  });

  const shareMessage = localizedShareText(
    me,
    i18n.language,
    t('referral.shareFallback', { code: me.code, count: me.rewardPerConversion }),
  );

  const shareCode = () => {
    if (!me.code) return;
    void Share.share({ title: t('referral.shareTitle'), message: shareMessage }).catch(
      () => undefined,
    );
  };

  // Copy: web dùng Clipboard API sẵn có; native chưa có thư viện clipboard
  // trong deps nên mở Share sheet với đúng mã (pattern family/tuition).
  const copyCode = async () => {
    if (!me.code) return;
    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as
        | { clipboard?: { writeText: (text: string) => Promise<void> } }
        | undefined;
      try {
        if (nav?.clipboard) {
          await nav.clipboard.writeText(me.code);
          setNotice('copied');
          return;
        }
      } catch {
        // Clipboard bị chặn (quyền/context) → rơi xuống Share sheet bên dưới.
      }
    }
    void Share.share({ message: me.code }).catch(() => undefined);
  };

  const submit = () => {
    const values = { code, referredName, referredPhone, note };
    const error = validateReferralForm(values);
    setFormError(error);
    if (error) return;
    setNotice(null);
    apply.mutate(buildApplyBody(values));
  };

  const formErrorText =
    formError === 'code'
      ? t('referral.errorCode')
      : formError === 'name'
        ? t('referral.errorName')
        : formError === 'phone'
          ? t('referral.errorPhone')
          : null;

  const kpis: { testID: string; icon: IconName; gradient: 'primary' | 'amber' | 'teal' | 'green'; value: number; label: string }[] = [
    { testID: 'referral-kpi-total', icon: 'users', gradient: 'primary', value: me.totalReferred, label: t('referral.totalReferred') },
    { testID: 'referral-kpi-pending', icon: 'clock', gradient: 'amber', value: me.pendingCount, label: t('referral.pending') },
    { testID: 'referral-kpi-converted', icon: 'graduation', gradient: 'teal', value: me.convertedCount, label: t('referral.converted') },
    { testID: 'referral-kpi-rewarded', icon: 'gift', gradient: 'green', value: me.rewardedCount, label: t('referral.rewarded') },
  ];

  const renderReferral = (entry: ReferralEntry, index: number) => {
    const meta = STATUS_META[entry.status];
    const created = formatReferralDate(entry.creationTime, i18n.language);
    const converted = formatReferralDate(entry.convertedTime, i18n.language);
    return (
      <View key={entry.id || `${entry.referredNameMasked}-${index}`} testID={`referral-entry-${entry.id || index}`}>
        <Card accent={entry.status === 'Rewarded' ? 'rgba(46,213,115,0.55)' : undefined} style={{ padding: 13 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={entry.referredNameMasked || '?'} size={44} gradient={meta.gradient} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={textStyles.h3} numberOfLines={1}>
                {entry.referredNameMasked || '—'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Chip label={t(meta.labelKey)} icon={meta.icon} color={meta.color} filled={entry.status === 'Rewarded'} />
                {entry.rewardSpiritStones > 0 ? (
                  <Chip
                    label={t('referral.rewardEarned', { count: entry.rewardSpiritStones })}
                    icon="gem"
                    color={colors.gem}
                  />
                ) : null}
              </View>
              {created || converted ? (
                <Text style={textStyles.small}>
                  {[
                    created ? t('referral.referredOn', { date: created }) : '',
                    converted ? t('referral.convertedOn', { date: converted }) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          </View>
        </Card>
      </View>
    );
  };

  return (
    <Screen
      title={t('referral.title')}
      subtitle={t('referral.subtitle')}
      showBack
      testID="referral-screen"
      refreshing={referralQ.isRefetching}
      onRefresh={() => void referralQ.refetch()}
    >
      <QueryState
        isLoading={referralQ.isLoading}
        isError={referralQ.isError}
        error={referralQ.error}
        onRetry={() => void referralQ.refetch()}
      >
        {/* Hero: mascot + lời mời + thưởng mỗi lượt đăng ký */}
        <FadeIn>
          <View testID="referral-hero">
            <Card gradient="pink" style={{ padding: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Mascot size={88} mood="cheer" variant="pink" accessory="star" float />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '900', letterSpacing: 1 }}>
                    {t('referral.heroKicker')}
                  </Text>
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 21, lineHeight: 26 }}>
                    {t('referral.heroTitle')}
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13, lineHeight: 18 }}>
                    {t('referral.heroDesc', { count: me.rewardPerConversion })}
                  </Text>
                  <Chip
                    label={t('referral.perConversion', { count: me.rewardPerConversion })}
                    icon="gem"
                    color={colors.amber}
                    filled
                  />
                </View>
              </View>
            </Card>
          </View>
        </FadeIn>

        {/* Mã giới thiệu lớn + copy + chia sẻ native */}
        <FadeIn delay={60}>
          <View testID="referral-code-card">
            <Card accent="rgba(255,176,32,0.55)">
              <Text style={[textStyles.caption, { textAlign: 'center' }]}>
                {t('referral.myCode').toUpperCase()}
              </Text>
              <View style={styles.codeBox} testID="referral-code">
                <Icon name="gift" size={26} color={colors.amber} />
                <Text
                  selectable
                  accessibilityLabel={`${t('referral.myCode')}: ${me.code}`}
                  style={styles.codeText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {me.code || '—'}
                </Text>
              </View>
              <Text style={[textStyles.muted, { textAlign: 'center' }]}>{t('referral.codeHint')}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <GhostButton
                    title={t('common.copy')}
                    icon="copy"
                    disabled={!me.code}
                    onPress={() => void copyCode()}
                    testID="referral-copy"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <GradientButton
                    title={t('referral.share')}
                    icon="share"
                    gradient="pink"
                    disabled={!me.code}
                    onPress={shareCode}
                    testID="referral-share"
                  />
                </View>
              </View>
              {notice === 'copied' ? (
                <View style={styles.noticeRow} testID="referral-copied">
                  <Icon name="check" size={18} color={colors.green} />
                  <Text style={styles.noticeText}>{t('referral.copied')}</Text>
                </View>
              ) : null}
            </Card>
          </View>
        </FadeIn>

        {/* KPI giới thiệu */}
        <SectionHeader title={t('referral.kpiTitle')} icon="chart" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} testID="referral-kpis">
          {kpis.map((kpi) => (
            <View key={kpi.testID} style={{ width: '48.5%' }} testID={kpi.testID}>
              <Card style={{ padding: 13 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <IconBadge icon={kpi.icon} gradient={kpi.gradient} size={42} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 20 }}>{kpi.value}</Text>
                    <Text style={textStyles.small} numberOfLines={1}>
                      {kpi.label}
                    </Text>
                  </View>
                </View>
              </Card>
            </View>
          ))}
        </View>
        <View testID="referral-total-reward">
          <Card gradient="amber" style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge icon="gem" gradient="orange" size={46} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '900', letterSpacing: 0.6 }}>
                  {t('referral.totalReward').toUpperCase()}
                </Text>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 22 }}>
                  {me.totalRewardSpiritStones} {t('referral.stones')}
                </Text>
              </View>
              <Mascot size={52} mood="love" variant="teal" />
            </View>
          </Card>
        </View>

        {/* Form giới thiệu bạn: mã prefill của mình, sửa được */}
        <SectionHeader title={t('referral.formTitle')} icon="send" />
        <View testID="referral-form">
          <Card>
            <Text style={textStyles.muted}>{t('referral.formDesc')}</Text>
            <Field
              label={t('referral.codeLabel')}
              value={code}
              onChangeText={(text) => {
                codeEdited.current = true;
                setCode(text);
              }}
              placeholder={t('referral.codePlaceholder')}
              icon="gift"
              autoCapitalize="characters"
              testID="referral-form-code"
            />
            <Field
              label={t('referral.nameLabel')}
              value={referredName}
              onChangeText={setReferredName}
              placeholder={t('referral.namePlaceholder')}
              icon="user"
              autoCapitalize="words"
              testID="referral-form-name"
            />
            <Field
              label={t('referral.phoneLabel')}
              value={referredPhone}
              onChangeText={setReferredPhone}
              placeholder={t('referral.phonePlaceholder')}
              icon="message"
              keyboardType="phone-pad"
              autoCapitalize="none"
              testID="referral-form-phone"
            />
            <Field
              label={t('referral.noteLabel')}
              value={note}
              onChangeText={setNote}
              placeholder={t('referral.notePlaceholder')}
              icon="pen"
              multiline
              testID="referral-form-note"
            />
            {formErrorText ? (
              <Text style={styles.errorText} testID="referral-form-error">
                {formErrorText}
              </Text>
            ) : null}
            {apply.isError ? (
              <Text style={styles.errorText} testID="referral-submit-error">
                {t('referral.submitFailed')}
              </Text>
            ) : null}
            {notice === 'sent' || notice === 'already' ? (
              <View style={styles.noticeRow} testID="referral-submit-success">
                <Icon name="check" size={18} color={colors.green} />
                <Text style={[styles.noticeText, { flex: 1 }]}>
                  {notice === 'already' ? t('referral.submitAlready') : t('referral.submitSuccess')}
                </Text>
              </View>
            ) : null}
            <GradientButton
              title={t('referral.submit')}
              icon="send"
              gradient="pink"
              loading={apply.isPending}
              onPress={submit}
              testID="referral-submit"
            />
          </Card>
        </View>

        {/* Danh sách bạn đã giới thiệu + trạng thái */}
        <SectionHeader title={t('referral.listTitle')} icon="users" />
        {me.referrals.length === 0 ? (
          <View testID="referral-empty">
            <EmptyState message={t('referral.empty')} mood="think" />
          </View>
        ) : (
          <View style={{ gap: 12 }} testID="referral-list">
            {me.referrals.map(renderReferral)}
          </View>
        )}

        {/* Giải thích thưởng */}
        <SectionHeader title={t('referral.howTitle')} icon="sparkles" />
        <View testID="referral-how">
          <Card>
            {[
              t('referral.how1'),
              t('referral.how2'),
              t('referral.how3', { count: me.rewardPerConversion }),
            ].map((line, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <IconBadge
                  icon={i === 0 ? 'share' : i === 1 ? 'message' : 'gem'}
                  gradient={i === 0 ? 'pink' : i === 1 ? 'teal' : 'amber'}
                  size={36}
                />
                <Text style={[textStyles.body, { flex: 1 }]}>{line}</Text>
              </View>
            ))}
          </Card>
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = {
  codeBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
    backgroundColor: 'rgba(6,10,24,0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,176,32,0.65)',
    borderStyle: 'dashed' as const,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  codeText: {
    color: colors.amber,
    fontWeight: '900' as const,
    fontSize: 30,
    letterSpacing: 2.5,
    textAlign: 'center' as const,
  },
  noticeRow: {
    flexDirection: 'row' as const,
    gap: 7,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  noticeText: { color: colors.green, fontWeight: '900' as const, fontSize: 13.5, lineHeight: 18 },
  errorText: { color: colors.coral, fontWeight: '800' as const, fontSize: 13.5, lineHeight: 18 },
};
