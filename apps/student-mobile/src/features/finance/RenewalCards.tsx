import { View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  SectionHeader,
  textStyles,
} from '../../components/design/ui';
import { colors, type GradientName } from '../../components/design/theme';
import { Icon } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { formatMoney } from '../../lib/normalize';
import { renewalsMy } from './api';
import { invoiceStatusKey, parseRenewals, type RenewalBucket, type RenewalItem } from './renewals';

/** Màn đang hiển thị để CTA không điều hướng vòng về chính nó. */
export type RenewalContext = 'home' | 'parent' | 'tuition' | 'membership';

export const RENEWALS_QUERY_KEY = ['ec', 'renewals-my'] as const;

/**
 * Nhắc tái đăng ký/gia hạn dùng chung cho home (banner gọn),
 * góc phụ huynh, học phí và hội viên (thẻ đầy đủ).
 * Rỗng / đang tải / lỗi (kể cả 404 khi backend chưa có route) → ẩn lặng,
 * không làm vỡ màn hình chứa nó.
 */
function useRenewals() {
  const query = useQuery({
    queryKey: RENEWALS_QUERY_KEY,
    queryFn: renewalsMy,
    // Nhắc phụ: không retry để tránh spam khi route chưa sẵn sàng.
    retry: false,
  });
  return query.isSuccess ? parseRenewals(query.data) : [];
}

const TONE: Record<RenewalBucket, { gradient: GradientName; color: string; accent: string }> = {
  overdue: { gradient: 'coral', color: colors.coral, accent: 'rgba(255,90,118,0.55)' },
  d7: { gradient: 'orange', color: colors.orange, accent: 'rgba(255,122,69,0.55)' },
  d14: { gradient: 'amber', color: colors.amber, accent: 'rgba(255,176,32,0.5)' },
  d30: { gradient: 'primary', color: colors.primary, accent: 'rgba(47,168,255,0.45)' },
};

function formatDateOnly(value: string, language: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function useRenewalLabels() {
  const { t } = useTranslation();
  const daysLabel = (item: RenewalItem): string => {
    if (item.daysRemaining === null) return t(`renewal.bucket.${item.bucket}`);
    if (item.daysRemaining < 0) {
      return t('renewal.overdueDays', { count: Math.abs(item.daysRemaining) });
    }
    if (item.daysRemaining === 0) return t('renewal.endsToday');
    return t('renewal.daysLeft', { count: item.daysRemaining });
  };
  const titleOf = (item: RenewalItem): string =>
    item.sourceType === 'membership'
      ? item.planName || item.courseName || t('tuition.membership')
      : item.className || item.courseName || t('renewal.classLabel');
  return { daysLabel, titleOf };
}

function RenewalCard({
  item,
  context,
  index,
}: {
  item: RenewalItem;
  context: RenewalContext;
  index: number;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { daysLabel, titleOf } = useRenewalLabels();
  const tone = TONE[item.bucket];
  const statusKey = invoiceStatusKey(item.renewalInvoiceStatus);
  const statusLabel = statusKey ? t(statusKey) : item.renewalInvoiceStatus;
  const subtitleParts = [
    item.studentName,
    item.sourceType === 'class' ? item.courseName : '',
    item.sourceType === 'membership' ? t('renewal.membershipLabel') : t('renewal.classLabel'),
  ].filter((part, i, arr) => part && arr.indexOf(part) === i && part !== titleOf(item));

  return (
    <FadeIn delay={index * 45}>
      <Card accent={tone.accent} testID={`renewal-card-${item.id || index}`}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <IconBadge
            icon={item.sourceType === 'membership' ? 'crown' : 'graduation'}
            gradient={tone.gradient}
            size={50}
          />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={textStyles.h3}>{titleOf(item)}</Text>
            {subtitleParts.length ? (
              <Text style={textStyles.muted}>{subtitleParts.join(' · ')}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Chip
                label={daysLabel(item)}
                icon={item.bucket === 'overdue' ? 'alert' : 'clock'}
                color={tone.color}
                filled={item.bucket === 'overdue' || item.bucket === 'd7'}
              />
              {item.remainingSessions !== null ? (
                <Chip
                  label={
                    item.remainingSessions > 0
                      ? t('renewal.sessionsLeft', { count: item.remainingSessions })
                      : t('renewal.sessionsOut')
                  }
                  icon="calendar"
                  color={item.remainingSessions > 0 ? colors.teal : colors.coral}
                />
              ) : null}
              {item.endDate ? (
                <Chip
                  label={`${t('renewal.endsOn')}: ${formatDateOnly(item.endDate, i18n.language)}`}
                  icon="flag"
                  color={colors.primary}
                />
              ) : null}
            </View>
          </View>
        </View>

        {item.suggestedAmount !== null && item.suggestedAmount > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <Text style={textStyles.muted}>{t('renewal.suggestedAmount')}</Text>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 21 }}>
              {formatMoney(item.suggestedAmount, i18n.language)}
            </Text>
          </View>
        ) : null}

        {item.hasRenewalInvoice ? (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
                backgroundColor: 'rgba(47,168,255,0.1)',
                borderWidth: 1,
                borderColor: 'rgba(47,168,255,0.35)',
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              <Icon name="wallet" size={20} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>
                {t('renewal.invoiceReady')}
                {item.renewalInvoiceCode ? `: ${item.renewalInvoiceCode}` : ''}
              </Text>
              {statusLabel ? <Chip label={statusLabel} color={colors.amber} /> : null}
            </View>
            {context === 'tuition' ? (
              <Text style={textStyles.muted}>{t('renewal.invoiceBelow')}</Text>
            ) : (
              <GradientButton
                title={t('tuition.payNow')}
                icon="qr"
                gradient={tone.gradient}
                onPress={() => router.push('/tuition' as never)}
                testID={`renewal-pay-${item.id || index}`}
              />
            )}
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="message" size={18} color={colors.muted} />
              <Text style={[textStyles.muted, { flex: 1 }]}>{t('renewal.contactCenter')}</Text>
            </View>
            {context !== 'tuition' ? (
              <GhostButton
                title={
                  item.sourceType === 'membership' && context !== 'membership'
                    ? t('renewal.viewPlans')
                    : t('renewal.viewTuition')
                }
                icon={
                  item.sourceType === 'membership' && context !== 'membership' ? 'crown' : 'wallet'
                }
                onPress={() =>
                  router.push(
                    (item.sourceType === 'membership' && context !== 'membership'
                      ? '/membership'
                      : '/tuition') as never,
                  )
                }
                testID={`renewal-cta-${item.id || index}`}
              />
            ) : null}
          </>
        )}
      </Card>
    </FadeIn>
  );
}

/** Section thẻ gia hạn đầy đủ cho phụ huynh / học phí / hội viên. */
export function RenewalReminderSection({ context }: { context: Exclude<RenewalContext, 'home'> }) {
  const { t } = useTranslation();
  const items = useRenewals();
  if (!items.length) return null;
  return (
    <>
      <SectionHeader title={t('renewal.title')} icon="refresh" />
      <View style={{ gap: 12 }} testID="renewal-section">
        {items.map((item, i) => (
          <RenewalCard key={item.id || i} item={item} context={context} index={i} />
        ))}
      </View>
    </>
  );
}

/** Banner gọn ở home: mục khẩn nhất + số mục còn lại, bấm sang đúng màn xử lý. */
export function RenewalBanner() {
  const { t } = useTranslation();
  const router = useRouter();
  const { daysLabel, titleOf } = useRenewalLabels();
  const items = useRenewals();
  const first = items[0];
  if (!first) return null;
  const tone = TONE[first.bucket];
  const target =
    first.hasRenewalInvoice || first.sourceType === 'class' ? '/tuition' : '/membership';
  return (
    <FadeIn delay={150}>
      <Card
        gradient={tone.gradient}
        onPress={() => router.push(target as never)}
        accessibilityLabel={t('renewal.title')}
        testID="renewal-banner"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <Mascot size={58} mood="think" variant="amber" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16.5 }}>
              {t('renewal.title')}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5, lineHeight: 18 }}>
              {titleOf(first)} · {daysLabel(first)}
              {first.remainingSessions !== null && first.remainingSessions > 0
                ? ` · ${t('renewal.sessionsLeft', { count: first.remainingSessions })}`
                : ''}
              {items.length > 1 ? ` · ${t('renewal.moreItems', { count: items.length - 1 })}` : ''}
            </Text>
          </View>
          <Icon name="chevronRight" size={24} color="#FFFFFF" />
        </View>
      </Card>
    </FadeIn>
  );
}
