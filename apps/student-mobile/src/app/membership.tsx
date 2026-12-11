import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot, QueryState } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { getMemberships, purchaseMembership } from '../features/finance/api';
import { asArray, formatMoney, idOf, pickNum, pickStr, titleOf } from '../lib/normalize';

export default function MembershipScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['ec', 'memberships'], queryFn: getMemberships });
  const purchase = useMutation({
    mutationFn: (id: string) => purchaseMembership(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['ec'] }),
  });
  const items = asArray(query.data, 'items', 'memberships', 'plans', 'packages');
  return (
    <GameScreen title={`👑 ${t('tuition.membership')}`} testID="membership-screen">
      <Mascot emoji="👑" size={56} />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('tuition.membershipEmpty')}
        onRetry={() => void query.refetch()}
      >
        <VStack space="md">
          {items.map((plan, i) => (
            <GameCard key={idOf(plan) || i} accent="#F59E0B">
              <Text className="text-lg font-bold">{titleOf(plan, `${t('tuition.membership')} ${i + 1}`)}</Text>
              {pickStr(plan, ['description', 'benefits', 'type', 'scope']) ? (
                <Text className="text-muted-foreground">{pickStr(plan, ['description', 'benefits', 'type', 'scope'])}</Text>
              ) : null}
              <Text className="text-xl font-bold">
                {formatMoney(pickNum(plan, ['price', 'amount', 'fee']), i18n.language)}
                {pickNum(plan, ['durationDays', 'days']) ? ` / ${pickNum(plan, ['durationDays', 'days'])}` : ''}
              </Text>
              {pickStr(plan, ['status']) ? <Text>{pickStr(plan, ['status'])}</Text> : null}
              <AppButton
                title={t('tuition.buy')}
                loading={purchase.isPending}
                onPress={() => purchase.mutate(idOf(plan))}
              />
            </GameCard>
          ))}
          {purchase.isSuccess ? <Text>✅ {t('common.success')}</Text> : null}
          {purchase.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
