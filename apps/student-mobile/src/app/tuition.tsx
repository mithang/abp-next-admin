import { useState } from 'react';
import { Image, Share, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  IconBadge,
  ProgressBar,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { createVietQr, getDebts, getInvoices } from '../features/finance/api';
import { RENEWALS_QUERY_KEY, RenewalReminderSection } from '../features/finance/RenewalCards';
import { ReceiptsSection, StudentRequestsSection } from '../features/finance/ReceiptsRequests';
import { asArray, asRecord, formatDate, formatMoney, idOf, pickNum, pickStr } from '../lib/normalize';

/** Học phí & công nợ: hóa đơn, hạn đóng, thanh toán VietQR. */
export default function TuitionScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const invoices = useQuery({ queryKey: ['ec', 'invoices'], queryFn: getInvoices });
  const debts = useQuery({ queryKey: ['ec', 'debts'], queryFn: getDebts });
  const vietqr = useMutation({ mutationFn: (id: string) => createVietQr(id) });
  const items = asArray(invoices.data, 'items', 'invoices');
  const [now] = useState(() => Date.now());
  const debtItems = asArray(debts.data, 'items', 'debts');
  const totalDebt =
    debtItems.reduce((sum, d) => sum + pickNum(d, ['remainingAmount', 'amount', 'balance', 'debtAmount']), 0) ||
    pickNum(asRecord(debts.data), ['totalDebt', 'total', 'amount']);
  const paidTotal = items.reduce((sum, inv) => sum + pickNum(inv, ['paidAmount']), 0);
  const grandTotal = items.reduce((sum, inv) => sum + pickNum(inv, ['amount', 'totalAmount']), 0);
  const qr = asRecord(vietqr.data);
  const qrImage = pickStr(qr, ['qrImageUrl', 'imageUrl', 'qrUrl']);
  const qrPayload = pickStr(qr, ['qrPayload', 'payload', 'qrContent', 'content']);

  const transferRows: [string, string][] = [
    [t('tuition.bank'), pickStr(qr, ['bankName', 'bank', 'bankBin'])],
    [t('tuition.accountNo'), pickStr(qr, ['accountNo', 'accountNumber'])],
    [t('tuition.accountName'), pickStr(qr, ['accountName', 'beneficiaryName'])],
    [t('tuition.amount'), pickNum(qr, ['amount']) ? formatMoney(pickNum(qr, ['amount']), i18n.language) : ''],
    [t('tuition.transferContent'), pickStr(qr, ['transferContent', 'description', 'note'])],
  ];

  return (
    <Screen
      title={t('tuition.title')}
      showBack
      testID="tuition-screen"
      refreshing={invoices.isRefetching}
      onRefresh={() => {
        void invoices.refetch();
        void debts.refetch();
        void qc.invalidateQueries({ queryKey: RENEWALS_QUERY_KEY });
        void qc.invalidateQueries({ queryKey: ['ec', 'receipts'] });
        void qc.invalidateQueries({ queryKey: ['ec', 'student-requests-my'] });
      }}
    >
      <FadeIn>
        <Card gradient={totalDebt > 0 ? 'orange' : 'green'} style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={76} mood={totalDebt > 0 ? 'think' : 'cheer'} variant="amber" float />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontWeight: '800', fontSize: 13 }}>
                {t('tuition.debt').toUpperCase()}
              </Text>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 27 }}>
                {formatMoney(totalDebt, i18n.language)}
              </Text>
              {grandTotal > 0 ? (
                <>
                  <ProgressBar
                    percent={(paidTotal / grandTotal) * 100}
                    height={10}
                    gradient="green"
                    trackColor="rgba(255,255,255,0.3)"
                  />
                  <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 12.5 }}>
                    {t('tuition.paid')}: {formatMoney(paidTotal, i18n.language)} /{' '}
                    {formatMoney(grandTotal, i18n.language)}
                  </Text>
                </>
              ) : null}
            </View>
          </View>
        </Card>
      </FadeIn>

      {/* Nhắc tái đăng ký/gia hạn (tự ẩn khi không có) */}
      <RenewalReminderSection context="tuition" />

      <SectionHeader title={t('tuition.invoices')} icon="wallet" />
      <QueryState
        isLoading={invoices.isLoading}
        isError={invoices.isError}
        error={invoices.error}
        isEmpty={!items.length}
        emptyMessage={t('tuition.empty')}
        emptyMood="cheer"
        onRetry={() => void invoices.refetch()}
      >
        <View style={{ gap: 12 }}>
          {items.map((inv, i) => {
            const status = pickStr(inv, ['status', 'paymentStatus']).toLowerCase();
            const paid = (status.includes('paid') && !status.includes('unpaid')) || pickNum(inv, ['paidAmount']) >= pickNum(inv, ['amount'], 1);
            const amount = pickNum(inv, ['amount', 'totalAmount']);
            const remaining = Math.max(0, amount - pickNum(inv, ['paidAmount']));
            const due = pickStr(inv, ['dueDate', 'deadline']);
            const overdue = !paid && due ? new Date(due).getTime() < now : false;
            return (
              <FadeIn key={idOf(inv) || i} delay={i * 45}>
                <Card accent={paid ? 'rgba(46,213,115,0.5)' : overdue ? 'rgba(255,90,118,0.55)' : 'rgba(255,176,32,0.45)'}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <IconBadge icon="wallet" gradient={paid ? 'green' : overdue ? 'coral' : 'amber'} size={48} />
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={textStyles.h3}>
                        {pickStr(inv, ['code', 'invoiceCode', 'title', 'name'], `#${i + 1}`)}
                      </Text>
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 20 }}>
                        {formatMoney(remaining || amount, i18n.language)}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        <Chip
                          label={paid ? t('tuition.paid') : overdue ? t('common.overdue') : t('tuition.unpaid')}
                          icon={paid ? 'check' : 'clock'}
                          color={paid ? colors.green : overdue ? colors.coral : colors.amber}
                          filled={paid || overdue}
                        />
                        {due ? (
                          <Chip
                            label={`${t('tuition.dueDate')}: ${formatDate(due, i18n.language)}`}
                            icon="calendar"
                            color={colors.primary}
                          />
                        ) : null}
                      </View>
                      {amount > 0 && pickNum(inv, ['paidAmount']) > 0 && !paid ? (
                        <ProgressBar percent={(pickNum(inv, ['paidAmount']) / amount) * 100} height={8} gradient="green" />
                      ) : null}
                    </View>
                  </View>
                  {!paid ? (
                    <GradientButton
                      title={t('tuition.payNow')}
                      icon="qr"
                      gradient="primary"
                      loading={vietqr.isPending}
                      onPress={() => vietqr.mutate(idOf(inv))}
                      testID={`vietqr-${idOf(inv)}`}
                    />
                  ) : null}
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>

      {vietqr.isError ? (
        <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>{t('common.failed')}</Text>
      ) : null}

      {vietqr.isSuccess ? (
        <FadeIn>
          <Card accent="rgba(56,189,248,0.55)" style={{ padding: 18 }}>
            <View style={{ alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <Icon name="qr" size={26} color={colors.primary} />
                <Text style={textStyles.h2}>VietQR</Text>
              </View>
              <Text style={[textStyles.muted, { textAlign: 'center' }]}>{t('tuition.scanQr')}</Text>
              {qrImage ? (
                <View style={styles.qrFrame}>
                  <Image source={{ uri: qrImage }} style={{ width: 230, height: 230 }} resizeMode="contain" />
                </View>
              ) : (
                <Mascot size={84} mood="happy" variant="blue" />
              )}
            </View>
            <Text style={textStyles.h3}>{t('tuition.transferInfo')}</Text>
            {transferRows
              .filter(([, v]) => v)
              .map(([label, value]) => (
                <View key={label} style={styles.transferRow}>
                  <Text style={textStyles.muted}>{label}</Text>
                  <Text selectable style={{ color: colors.text, fontWeight: '900', flex: 1, textAlign: 'right' }}>
                    {value}
                  </Text>
                </View>
              ))}
            {qrPayload && !qrImage ? (
              <View style={{ gap: 8 }}>
                <Text style={textStyles.caption}>VIETQR PAYLOAD</Text>
                <Text selectable style={{ color: colors.muted, fontSize: 11.5, lineHeight: 16 }}>
                  {qrPayload}
                </Text>
              </View>
            ) : null}
            <GhostButton
              title={t('common.copy')}
              icon="send"
              onPress={() =>
                void Share.share({
                  message: transferRows.filter(([, v]) => v).map(([l, v]) => `${l}: ${v}`).join('\n'),
                }).catch(() => undefined)
              }
            />
          </Card>
        </FadeIn>
      ) : null}

      <ReceiptsSection />

      <StudentRequestsSection invoices={items} />
    </Screen>
  );
}

const styles = {
  qrFrame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
  },
  transferRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
};
