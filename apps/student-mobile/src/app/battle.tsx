import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, Mascot, QueryState, SectionTitle } from '../components/game-ui';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { createBattle, getLeaderboard, joinBattle } from '../features/social/api';
import { asArray, asRecord, idOf, pickNum, pickStr, titleOf } from '../lib/normalize';

type BoardType = 'stars' | 'days' | 'friends';
const MEDALS = ['🥇', '🥈', '🥉'];

export default function BattleScreen() {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [board, setBoard] = useState<BoardType>('stars');
  const create = useMutation({ mutationFn: createBattle });
  const join = useMutation({ mutationFn: () => joinBattle(code.trim()) });
  const leaderboard = useQuery({
    queryKey: ['ec', 'leaderboard', board],
    queryFn: () => getLeaderboard(board),
  });
  const rows = asArray(leaderboard.data, 'items', 'entries', 'rows');
  const created = asRecord(create.data);
  const inviteCode = pickStr(created, ['inviteCode', 'code', 'roomCode']);

  return (
    <GameScreen title={`⚔️ ${t('social.battle')}`} testID="battle-screen">
      <Mascot emoji="⚔️" size={56} />
      <VStack space="md">
        <GameCard accent="#F87171">
          <AppButton title={t('social.createBattle')} loading={create.isPending} onPress={() => create.mutate()} />
          {inviteCode ? (
            <Text selectable className="text-center text-2xl font-bold">
              {t('social.inviteCode')}: {inviteCode}
            </Text>
          ) : null}
          {create.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
        </GameCard>
        <GameCard>
          <AppInput label={t('social.inviteCode')} value={code} onChangeText={setCode} placeholder={t('social.enterCode')} autoCapitalize="characters" />
          <AppButton title={t('social.joinBattle')} variant="outline" loading={join.isPending} disabled={!code.trim()} onPress={() => join.mutate()} />
          {join.isSuccess ? <Text>✅ {t('common.success')}</Text> : null}
          {join.isError ? <Text className="text-destructive">{t('common.failed')}</Text> : null}
        </GameCard>
      </VStack>

      <SectionTitle>📊 {t('social.leaderboard')}</SectionTitle>
      <View className="flex-row gap-2">
        {(['stars', 'days', 'friends'] as BoardType[]).map((type) => (
          <View key={type} className="flex-1">
            <AppButton
              title={type === 'stars' ? `⭐ ${t('social.byStars')}` : type === 'days' ? `🔥 ${t('social.byDays')}` : `👥 ${t('social.friends')}`}
              variant={board === type ? 'solid' : 'outline'}
              onPress={() => setBoard(type)}
            />
          </View>
        ))}
      </View>
      <QueryState
        isLoading={leaderboard.isLoading}
        isError={leaderboard.isError}
        error={leaderboard.error}
        isEmpty={!rows.length}
        emptyMessage={t('social.emptyLeaderboard')}
        onRetry={() => void leaderboard.refetch()}
      >
        <VStack space="sm">
          {rows.map((row, i) => (
            <GameCard key={idOf(row) || i} accent={i === 0 ? '#F59E0B' : undefined}>
              <View className="flex-row items-center gap-3">
                <Text className="text-2xl">{MEDALS[i] ?? `#${i + 1}`}</Text>
                <Text className="flex-1 text-base font-bold">
                  {pickStr(row, ['studentName', 'userName', 'name', 'displayName'], titleOf(row, `#${i + 1}`))}
                </Text>
                <Text className="font-bold">
                  {board === 'days' ? '🔥' : '⭐'} {pickNum(row, ['stars', 'score', 'days', 'streakDays', 'value', 'points'])}
                </Text>
              </View>
            </GameCard>
          ))}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
