import { Image, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, QueryState, SectionTitle } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { createVietQr, getDebts, getInvoices } from '../features/finance/api';
import { asArray, asRecord, formatDate, formatMoney, idOf, pickNum, pickStr } from '../lib/normalize';

export default function TuitionScreen() {
  const { t, i18n } = useTranslation();
  const invoices = useQuery({ queryKey: ['ec', 'invoices'], queryFn: getInvoices });
  const debts = useQuery({ queryKey: ['ec', 'debts'], queryFn: getDebts });
  const vietqr = useMutation({ mutationFn: (id: string) => createVietQr(id) });
  const items = asArray(invoices.data, 'items', 'invoices');
  const debtItems = asArray(debts.data, 'items', 'debts');
  const totalDebt =
    pickNum(asRecord(debts.data), ['totalDebt', 'total', 'amount']) ||
    debtItems.reduce((sum, d) => sum + pickNum(d, ['amount', 'remainingAmount', 'balance', 'debtAmount']), 0);
  const qr = asRecord(vietqr.data);
  const qrImage = pickStr(qr, ['qrImageUrl', 'imageUrl', 'qrUrl']);
  const qrPayload = pickStr(qr, ['qrPayload', 'payload', 'qrContent', 'content']);

  return (
    <GameScreen title={`💰 ${t('tuition.title')}`} testID="tuition-screen">
      <GameCard accent="#F59E0B">
        <Text className="text-base font-bold">
          {t('tuition.debt')}: {formatMoney(totalDebt, i18n.language)}
        </Text>
      </GameCard>
      <SectionTitle>{t('tuition.invoices')}</SectionTitle>
      <QueryState
        isLoading={invoices.isLoading}
        isError={invoices.isError}
        error={invoices.error}
        isEmpty={!items.length}
        emptyMessage={t('tuition.empty')}
        onRetry={() => void invoices.refetch()}
      >
        <VStack space="md">
          {items.map((inv, i) => {
            const status = pickStr(inv, ['status', 'paymentStatus']).toLowerCase();
            const paid = status.includes('paid') && !status.includes('unpaid');
            const amount = pickNum(inv, ['amount', 'totalAmount', 'remainingAmount', 'balance']);
            return (
              <GameCard key={idOf(inv) || i} accent={paid ? '#22C55E' : '#F59E0B'}>
                <Text className="text-base font-bold">
                  {pickStr(inv, ['code', 'invoiceCode', 'title', 'name'], `#${i + 1}`)}
                </Text>
                <Text className="text-xl font-bold">{formatMoney(amount, i18n.language)}</Text>
                <Text className="text-muted-foreground">
                  {paid ? `✅ ${t('tuition.paid')}` : `⏳ ${t('tuition.unpaid')}`}
                  {pickStr(inv, ['dueDate', 'deadline'])
                    ? ` • ${t('tuition.dueDate')}: ${formatDate(pickStr(inv, ['dueDate', 'deadline']), i18n.language)}`
                    : ''}
                </Text>
                {!paid ? (
                  <AppButton
                    title={`📱 ${t('tuition.payVietQr')}`}
                    loading={vietqr.isPending}
                    onPress={() => vietqr.mutate(idOf(inv))}
                  />
                ) : null}
              </GameCard>
            );
          })}
        </VStack>
      </QueryState>

      {vietqr.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
      {vietqr.isSuccess ? (
        <GameCard accent="#38BDF8">
          <Heading size="md">📱 VietQR</Heading>
          <Text className="text-muted-foreground">{t('tuition.scanQr')}</Text>
          {qrImage ? (
            <Image source={{ uri: qrImage }} style={{ width: 240, height: 240, alignSelf: 'center' }} resizeMode="contain" />
          ) : null}
          <SectionTitle>{t('tuition.transferInfo')}</SectionTitle>
          <View>
            {[
              ['bankName', 'bank'],
              ['accountNumber', 'accountNo'],
              ['accountName', 'beneficiaryName'],
              ['transferContent', 'description', 'note'],
            ].map((keys) => {
              const v = pickStr(qr, keys);
              return v ? <Text key={keys[0]} selectable>{v}</Text> : null;
            })}
            {pickNum(qr, ['amount']) ? (
              <Text className="font-bold">{t('tuition.amount')}: {formatMoney(pickNum(qr, ['amount']), i18n.language)}</Text>
            ) : null}
            {qrPayload && !qrImage ? (
              <Text selectable className="text-xs text-muted-foreground">{qrPayload}</Text>
            ) : null}
          </View>
        </GameCard>
      ) : null}
    </GameScreen>
  );
}
