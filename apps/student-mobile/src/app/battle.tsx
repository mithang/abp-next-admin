import { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  QueryState,
  Screen,
  SectionHeader,
  Segmented,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import { createBattle, getLeaderboard, joinBattle } from '../features/social/api';
import { asArray, asRecord, idOf, pickBool, pickNum, pickStr, titleOf } from '../lib/normalize';

type BoardType = 'stars' | 'days' | 'friends';
const MEDAL_GRADIENTS = ['amber', 'primary', 'orange'] as const;

/** Thách đấu bạn bè 1-1 + bảng xếp hạng sao/ngày/bạn bè. */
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
  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);

  const shareCode = () => {
    if (!inviteCode) return;
    void Share.share({ message: `${t('social.battle')} · ${t('social.roomCode')}: ${inviteCode}` }).catch(() => undefined);
  };

  return (
    <Screen
      title={t('social.battle')}
      subtitle={t('social.battleSubtitle')}
      showBack
      testID="battle-screen"
      refreshing={leaderboard.isRefetching}
      onRefresh={() => void leaderboard.refetch()}
    >
      <FadeIn>
        <Card gradient="coral" style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <Mascot size={74} mood="cheer" variant="teal" />
            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>VS</Text>
            </View>
            <Mascot size={74} mood="think" variant="violet" accessory="headphones" />
          </View>
          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 19, textAlign: 'center' }}>
            {t('social.battle')}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.92)', textAlign: 'center', fontSize: 13.5 }}>
            {t('games.battleDesc')}
          </Text>
          <GradientButton
            title={t('social.createRoom')}
            icon="swords"
            gradient="amber"
            loading={create.isPending}
            onPress={() => create.mutate()}
            testID="create-battle"
          />
          {inviteCode ? (
            <View style={{ gap: 9 }}>
              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>{t('social.roomCode').toUpperCase()}</Text>
                <Text selectable style={styles.codeText}>{inviteCode}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12.5 }}>{t('social.shareCode')}</Text>
              </View>
              <GhostButton title={t('common.copy')} icon="send" onPress={shareCode} />
            </View>
          ) : null}
          {create.isError ? (
            <Text style={{ color: '#FECDD3', fontWeight: '800', textAlign: 'center' }}>{t('common.failed')}</Text>
          ) : null}
        </Card>
      </FadeIn>

      <Card>
        <Field
          label={t('social.inviteCode')}
          value={code}
          onChangeText={setCode}
          placeholder={t('social.enterCode')}
          autoCapitalize="characters"
          icon="qr"
        />
        <GradientButton
          title={t('social.joinRoom')}
          icon="users"
          gradient="violet"
          loading={join.isPending}
          disabled={!code.trim()}
          onPress={() => join.mutate()}
        />
        {join.isSuccess ? (
          <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
            <Icon name="check" size={18} color={colors.green} />
            <Text style={{ color: colors.green, fontWeight: '900' }}>{t('common.success')}</Text>
          </View>
        ) : null}
        {join.isError ? <Text style={{ color: colors.coral, fontWeight: '800' }}>{t('common.failed')}</Text> : null}
      </Card>

      <SectionHeader title={t('social.leaderboard')} icon="trophy" />
      <Segmented<BoardType>
        value={board}
        onChange={setBoard}
        options={[
          { value: 'stars', label: t('social.byStars'), icon: 'star' },
          { value: 'days', label: t('social.byDays'), icon: 'flame' },
          { value: 'friends', label: t('social.friends'), icon: 'users' },
        ]}
      />
      <QueryState
        isLoading={leaderboard.isLoading}
        isError={leaderboard.isError}
        error={leaderboard.error}
        isEmpty={!rows.length}
        emptyMessage={t('social.emptyLeaderboard')}
        emptyMood="think"
        onRetry={() => void leaderboard.refetch()}
      >
        <View style={{ gap: 12 }}>
          {top3.length ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
              {[top3[1], top3[0], top3[2]].map((row, slot) => {
                if (!row) return <View key={slot} style={{ flex: 1 }} />;
                const rank = pickNum(row, ['rank'], slot === 1 ? 1 : slot === 0 ? 2 : 3);
                const name = pickStr(row, ['displayName', 'studentName', 'userName', 'name'], titleOf(row, `#${rank}`));
                const value = pickNum(row, ['totalStars', 'stars', 'score', 'totalCheckInDays', 'days', 'currentStreak', 'value', 'points']);
                const isMe = pickBool(row, ['isCurrentUser']);
                return (
                  <Card
                    key={idOf(row) || slot}
                    gradient={rank === 1 ? 'amber' : undefined}
                    accent={isMe ? colors.primary : undefined}
                    style={{ flex: 1, paddingVertical: rank === 1 ? 20 : 14, alignItems: 'center' }}
                  >
                    <View style={{ alignItems: 'center', gap: 6, width: '100%' }}>
                      {rank === 1 ? <Icon name="crown" size={26} color="#FFFFFF" /> : null}
                      <Avatar name={name} size={rank === 1 ? 58 : 46} gradient={MEDAL_GRADIENTS[rank - 1] ?? 'primary'} />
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
                        {name}{isMe ? ` (${t('social.you')})` : ''}
                      </Text>
                      <Chip
                        label={`${value}`}
                        icon={board === 'days' ? 'flame' : 'star'}
                        color={rank === 1 ? colors.coral : colors.amber}
                        filled={rank === 1}
                      />
                      <Text style={{ color: rank === 1 ? '#FFFFFF' : colors.faint, fontWeight: '900', fontSize: 17 }}>
                        #{rank}
                      </Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}

          {rest.map((row, i) => {
            const rank = pickNum(row, ['rank'], i + 4);
            const name = pickStr(row, ['displayName', 'studentName', 'userName', 'name'], titleOf(row, `#${rank}`));
            const value = pickNum(row, ['totalStars', 'stars', 'score', 'totalCheckInDays', 'days', 'currentStreak', 'value', 'points']);
            const isMe = pickBool(row, ['isCurrentUser']);
            return (
              <Card key={idOf(row) || i} accent={isMe ? colors.primary : undefined} style={{ padding: 13 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={{ color: colors.muted, fontWeight: '900', fontSize: 16, width: 34 }}>#{rank}</Text>
                  <Avatar name={name} size={42} gradient="violet" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={textStyles.h3}>
                      {name}{isMe ? ` (${t('social.you')})` : ''}
                    </Text>
                    <Text style={textStyles.small}>
                      {t('home.level')} {pickNum(row, ['level'], 1)} · {t('social.wins')}: {pickNum(row, ['battleWins'])}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Icon
                      name={board === 'days' ? 'flame' : 'star'}
                      size={18}
                      color={board === 'days' ? colors.flame : colors.star}
                      filled
                    />
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>{value}</Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = {
  vsBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  vsText: { color: colors.coralDark, fontWeight: '900' as const, fontSize: 17 },
  codeBox: {
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: 'rgba(6,10,24,0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  codeLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '900' as const, letterSpacing: 1.2 },
  codeText: { color: '#FFFFFF', fontSize: 30, fontWeight: '900' as const, letterSpacing: 3 },
};
