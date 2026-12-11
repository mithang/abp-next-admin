import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, ProgressBar, QueryState, SectionTitle } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { getAchievements, getLearningHistory, redeemReward } from '../features/home/api';
import { asArray, idOf, pickBool, pickNum, pickStr, titleOf } from '../lib/normalize';

const ICONS = ['🏆', '🎯', '🔥', '⭐', '💎', '📚'];

export default function AchievementsScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const achievements = useQuery({ queryKey: ['ec', 'achievements'], queryFn: getAchievements });
  const history = useQuery({ queryKey: ['ec', 'history'], queryFn: getLearningHistory });
  const redeem = useMutation({
    mutationFn: () => redeemReward(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['ec'] }),
  });
  const items = asArray(achievements.data, 'items', 'achievements');
  const historyItems = asArray(history.data, 'items', 'days', 'entries', 'weeks');

  return (
    <GameScreen title={`🏆 ${t('study.achievements')}`} testID="achievements-screen">
      <QueryState
        isLoading={achievements.isLoading}
        isError={achievements.isError}
        error={achievements.error}
        isEmpty={!items.length}
        onRetry={() => void achievements.refetch()}
      >
        <VStack space="sm">
          {items.map((a, i) => {
            const unlocked = pickBool(a, ['isUnlocked', 'unlocked', 'earned', 'isEarned']);
            const target = pickNum(a, ['target', 'goal']);
            return (
              <GameCard key={idOf(a) || i} accent={unlocked ? '#F59E0B' : undefined}>
                <Text className="text-base font-bold">
                  {unlocked ? ICONS[i % ICONS.length] : '🔒'} {titleOf(a, `${t('study.achievements')} ${i + 1}`)}
                </Text>
                {pickStr(a, ['description', 'type', 'category']) ? (
                  <Text className="text-muted-foreground">{pickStr(a, ['description', 'type', 'category'])}</Text>
                ) : null}
                {target ? <ProgressBar percent={(pickNum(a, ['progress', 'current']) / target) * 100} /> : null}
              </GameCard>
            );
          })}
        </VStack>
      </QueryState>

      <SectionTitle>🎁 {t('study.rewards')}</SectionTitle>
      <GameCard accent="#A78BFA">
        <Text>{t('study.redeem')}</Text>
        <AppButton title={`💎 ${t('study.redeem')}`} loading={redeem.isPending} onPress={() => redeem.mutate()} />
        {redeem.isSuccess ? <Text>✅ {t('common.success')}</Text> : null}
        {redeem.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
      </GameCard>

      <SectionTitle>📈 {t('study.history')}</SectionTitle>
      <QueryState
        isLoading={history.isLoading}
        isError={history.isError}
        error={history.error}
        isEmpty={!historyItems.length}
        onRetry={() => void history.refetch()}
      >
        <VStack space="sm">
          {historyItems.slice(0, 31).map((h, i) => (
            <GameCard key={idOf(h) || i}>
              <Text className="font-semibold">
                {pickStr(h, ['date', 'day', 'label', 'week'], `#${i + 1}`)} • ⭐ {pickNum(h, ['stars', 'earnedStars'])} • ⏱️ {pickNum(h, ['minutes', 'studyMinutes', 'durationMinutes'])}
              </Text>
              <ProgressBar percent={Math.min(100, pickNum(h, ['minutes', 'studyMinutes']) * 2 || pickNum(h, ['progressPercent']))} />
            </GameCard>
          ))}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
