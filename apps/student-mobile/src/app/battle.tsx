import { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Card,
  Chip,
  FadeIn,
  GhostButton,
  GradientButton,
  MenuRow,
  QueryState,
  Screen,
  SectionHeader,
  Segmented,
  Skeleton,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { Field } from '../components/design/Field';
import {
  acceptBattle,
  challengeFriend,
  createBattle,
  getFriends,
  getIncomingBattles,
  getLeaderboard,
  joinBattle,
} from '../features/social/api';
import {
  parseBattleResult,
  parseFriends,
  parseIncomingBattles,
  type FriendEntry,
  type IncomingBattle,
} from '../features/social/league';
import { GAMES } from '../lib/model';
import type { GameType } from '../features/learning/api';
import { asArray, asRecord, idOf, pickBool, pickNum, pickStr, titleOf } from '../lib/normalize';

type BoardType = 'stars' | 'days' | 'friends';
const MEDAL_GRADIENTS = ['amber', 'primary', 'orange'] as const;

/** Thách đấu bạn bè 1-1 + bảng xếp hạng sao/ngày/bạn bè. */
export default function BattleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const [board, setBoard] = useState<BoardType>('stars');
  const [gameType, setGameType] = useState<GameType>('grammar-battle');
  const [challengedName, setChallengedName] = useState('');
  const [resultKind, setResultKind] = useState<'challenge' | 'accept' | null>(null);
  const create = useMutation({ mutationFn: createBattle });
  const join = useMutation({ mutationFn: () => joinBattle(code.trim()) });
  const friendsQ = useQuery({ queryKey: ['ec', 'friends'], queryFn: getFriends });
  const incomingQ = useQuery({ queryKey: ['ec', 'battles', 'incoming'], queryFn: getIncomingBattles });
  const friends = parseFriends(friendsQ.data);
  const incoming = parseIncomingBattles(incomingQ.data);
  const challenge = useMutation({
    mutationFn: (friend: FriendEntry) => challengeFriend(friend.userId, gameType),
    onMutate: (friend) => setChallengedName(friend.displayName),
    onSuccess: () => {
      setResultKind('challenge');
      void qc.invalidateQueries({ queryKey: ['ec', 'battles'] });
    },
  });
  const accept = useMutation({
    mutationFn: (battle: IncomingBattle) => acceptBattle(battle.id),
    onSuccess: () => {
      setResultKind('accept');
      void qc.invalidateQueries({ queryKey: ['ec', 'battles'] });
      void incomingQ.refetch();
    },
  });
  const battleResult = parseBattleResult(resultKind === 'accept' ? accept.data : challenge.data);
  const resultGame = GAMES.find((g) => g.type === battleResult.gameType);
  const shareResultCode = () => {
    if (!battleResult.inviteCode) return;
    void Share.share({
      message: `${t('social.battle')} · ${t('social.roomCode')}: ${battleResult.inviteCode}`,
    }).catch(() => undefined);
  };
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
      refreshing={leaderboard.isRefetching || friendsQ.isRefetching || incomingQ.isRefetching}
      onRefresh={() => {
        void leaderboard.refetch();
        void friendsQ.refetch();
        void incomingQ.refetch();
      }}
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

      <MenuRow
        icon="trophy"
        gradient="amber"
        title={t('league.entryTitle')}
        subtitle={t('league.entryDesc')}
        onPress={() => router.push('/league' as never)}
        testID="battle-league-entry"
      />

      {(challenge.isSuccess || accept.isSuccess) && (battleResult.inviteCode || battleResult.id) ? (
        <View testID="battle-result">
          <Card gradient="green" style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="swords" size={24} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 16.5, flex: 1 }}>
                {resultKind === 'accept' ? t('social.accepted') : t('social.challengeSent')}
              </Text>
            </View>
            <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 13.5 }}>
              {t('social.battleRoomReady')}
              {battleResult.opponentName || challengedName
                ? ` · ${battleResult.opponentName || challengedName}`
                : ''}
              {resultGame ? ` · ${t(resultGame.titleKey)}` : ''}
            </Text>
            {battleResult.inviteCode ? (
              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>{t('social.roomCode').toUpperCase()}</Text>
                <Text selectable style={styles.codeText}>{battleResult.inviteCode}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12.5 }}>
                  {t('social.waitingOpponent')}
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {battleResult.inviteCode ? (
                <View style={{ flex: 1 }}>
                  <GhostButton
                    title={t('common.copy')}
                    icon="send"
                    onPress={shareResultCode}
                    testID="battle-result-share"
                  />
                </View>
              ) : null}
              {resultGame ? (
                <View style={{ flex: 1 }}>
                  <GradientButton
                    title={t('social.playBattleGame')}
                    icon="play"
                    gradient="amber"
                    onPress={() =>
                      router.push({ pathname: '/game/[type]', params: { type: resultGame.type } } as never)
                    }
                    testID="battle-result-play"
                  />
                </View>
              ) : null}
            </View>
          </Card>
        </View>
      ) : null}
      {challenge.isError || accept.isError ? (
        <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }} testID="battle-action-error">
          {t('common.failed')}
        </Text>
      ) : null}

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

      <SectionHeader title={t('social.incomingTitle')} icon="bell" />
      <View style={{ gap: 12 }} testID="incoming-battles">
        {incomingQ.isLoading ? (
          <Skeleton height={92} radius={24} />
        ) : incomingQ.isError ? (
          <Card accent="rgba(255,90,118,0.5)">
            <Text style={textStyles.muted}>{t('common.offlineHint')}</Text>
            <GhostButton
              title={t('common.retry')}
              icon="refresh"
              onPress={() => void incomingQ.refetch()}
              testID="incoming-retry"
            />
          </Card>
        ) : incoming.length === 0 ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Mascot size={54} mood="happy" variant="teal" />
              <Text style={[textStyles.body, { flex: 1 }]}>{t('social.incomingEmpty')}</Text>
            </View>
          </Card>
        ) : (
          incoming.map((battle) => {
            const game = GAMES.find((g) => g.type === battle.gameType);
            const pending = accept.isPending && accept.variables?.id === battle.id;
            return (
              <View key={battle.id} testID={`incoming-battle-${battle.id}`}>
                <Card accent="rgba(255,176,32,0.55)" style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Avatar name={battle.challengerName || '?'} size={48} gradient="coral" />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={textStyles.h3} numberOfLines={1}>
                        {t('social.incomingFrom', { name: battle.challengerName || t('social.friends') })}
                      </Text>
                      <Text style={textStyles.small}>
                        {game ? t(game.titleKey) : t('social.battle')}
                        {battle.inviteCode ? ` · ${t('social.roomCode')}: ${battle.inviteCode}` : ''}
                      </Text>
                    </View>
                  </View>
                  <GradientButton
                    title={t('social.accept')}
                    icon="swords"
                    gradient="coral"
                    loading={pending}
                    disabled={accept.isPending}
                    onPress={() => accept.mutate(battle)}
                    testID={`accept-battle-${battle.id}`}
                  />
                </Card>
              </View>
            );
          })
        )}
      </View>

      <SectionHeader title={t('social.friendsTitle')} icon="users" />
      <View style={{ gap: 12 }} testID="friends-section">
        <Card style={{ padding: 14 }}>
          <Text style={textStyles.h3}>{t('social.chooseGame')}</Text>
          <Text style={textStyles.muted}>{t('social.challengeDesc')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
            {GAMES.map((g) => {
              const active = g.type === gameType;
              return (
                <Pressable
                  key={g.type}
                  onPress={() => setGameType(g.type)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t(g.titleKey)}
                  testID={`challenge-game-${g.type}`}
                  style={[styles.gameChip, active && styles.gameChipActive]}
                >
                  <Icon name={g.icon} size={17} color={active ? '#FFFFFF' : colors.muted} />
                  <Text style={[styles.gameChipText, active && { color: '#FFFFFF' }]}>{t(g.titleKey)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Card>
        {friendsQ.isLoading ? (
          <Skeleton height={92} radius={24} />
        ) : friendsQ.isError ? (
          <Card accent="rgba(255,90,118,0.5)">
            <Text style={textStyles.muted}>{t('common.offlineHint')}</Text>
            <GhostButton
              title={t('common.retry')}
              icon="refresh"
              onPress={() => void friendsQ.refetch()}
              testID="friends-retry"
            />
          </Card>
        ) : friends.length === 0 ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Mascot size={54} mood="think" variant="violet" />
              <Text style={[textStyles.body, { flex: 1 }]}>{t('social.friendsEmpty')}</Text>
            </View>
          </Card>
        ) : (
          friends.map((friend) => {
            const pending = challenge.isPending && challenge.variables?.userId === friend.userId;
            return (
              <View key={friend.userId} testID={`friend-${friend.userId}`}>
                <Card style={{ padding: 13 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Avatar name={friend.displayName || '?'} size={46} gradient="violet" />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={textStyles.h3} numberOfLines={1}>
                        {friend.displayName || t('social.friends')}
                      </Text>
                      <Text style={textStyles.small}>
                        {t('home.level')} {friend.level}
                        {friend.currentStreak ? ` · ${friend.currentStreak} ${t('home.streak')}` : ''}
                        {friend.totalStars ? ` · ${friend.totalStars} ${t('home.stars')}` : ''}
                        {friend.battleWins ? ` · ${t('social.wins')}: ${friend.battleWins}` : ''}
                      </Text>
                      {friend.isOnline ? (
                        <Chip label={t('social.online')} icon="check" color={colors.green} filled />
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => challenge.mutate(friend)}
                      disabled={challenge.isPending}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('social.challenge')} ${friend.displayName}`}
                      accessibilityState={{ disabled: challenge.isPending, busy: pending }}
                      testID={`challenge-friend-${friend.userId}`}
                      style={({ pressed }) => [
                        styles.challengeBtn,
                        pressed && { opacity: 0.8 },
                        challenge.isPending && { opacity: 0.5 },
                      ]}
                    >
                      <Icon name="swords" size={17} color="#FFFFFF" />
                      <Text style={styles.challengeBtnText}>
                        {pending ? t('common.loading') : t('social.challenge')}
                      </Text>
                    </Pressable>
                  </View>
                </Card>
              </View>
            );
          })
        )}
      </View>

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
  gameChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'rgba(18,27,56,0.72)',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  gameChipActive: { backgroundColor: colors.coralDark, borderColor: colors.coral },
  gameChipText: { color: colors.muted, fontWeight: '800' as const, fontSize: 13.5 },
  challengeBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    minHeight: 46,
    borderRadius: 16,
    backgroundColor: colors.coralDark,
    borderBottomWidth: 4,
    borderBottomColor: '#881337',
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  challengeBtnText: { color: '#FFFFFF', fontWeight: '900' as const, fontSize: 13.5 },
};
