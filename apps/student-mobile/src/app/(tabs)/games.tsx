import { View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GradientButton,
  IconBadge,
  MenuRow,
  Screen,
  SectionHeader,
  textStyles,
} from '../../components/design/ui';
import { colors } from '../../components/design/theme';
import { Mascot } from '../../components/design/Mascot';
import { GAMES } from '../../lib/model';

/** Khu trò chơi: 5 game thật, mỗi game một cơ chế riêng. */
export default function GamesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen title={t('games.title')} subtitle={t('games.hubSubtitle')} testID="games-screen">
      <FadeIn>
        <Card gradient="violet" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
            <Mascot size={78} mood="cheer" variant="violet" accessory="headphones" float />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 18 }}>{t('games.title')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5, lineHeight: 19 }}>
                {t('games.hubSubtitle')}
              </Text>
            </View>
          </View>
        </Card>
      </FadeIn>

      {GAMES.map((g, i) => (
        <FadeIn key={g.type} delay={i * 55}>
          <Card>
            <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
              <IconBadge icon={g.icon} gradient={g.gradient} size={60} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={textStyles.h3}>{t(g.titleKey)}</Text>
                <Text style={textStyles.muted}>{t(g.descKey)}</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Chip
                    label={
                      g.secondsPerQuestion
                        ? `${g.secondsPerQuestion}s ${t('games.perQuestion')}`
                        : t('games.untimed')
                    }
                    icon="timer"
                    color={g.secondsPerQuestion ? colors.coral : colors.teal}
                  />
                  <Chip label={t('games.timed')} icon="bolt" color={colors.amber} />
                </View>
              </View>
            </View>
            <GradientButton
              title={t('games.startGame')}
              icon="play"
              gradient={g.gradient}
              onPress={() =>
                router.push({ pathname: '/game/[type]', params: { type: g.type } } as never)
              }
              testID={`game-${g.type}`}
            />
          </Card>
        </FadeIn>
      ))}

      <SectionHeader title={t('social.battle')} icon="swords" />
      <MenuRow
        icon="swords"
        gradient="coral"
        title={t('social.battle')}
        subtitle={t('games.battleDesc')}
        onPress={() => router.push('/battle' as never)}
      />
      <MenuRow
        icon="trophy"
        gradient="violet"
        title={t('league.entryTitle')}
        subtitle={t('league.entryDesc')}
        onPress={() => router.push('/league' as never)}
        testID="games-league"
      />
      <MenuRow
        icon="trophy"
        gradient="amber"
        title={t('social.leaderboard')}
        subtitle={t('social.leaderboardSubtitle')}
        onPress={() => router.push('/battle' as never)}
      />
      <MenuRow
        icon="notebook"
        gradient="orange"
        title={t('study.wrongAnswers')}
        subtitle={t('study.practiceWrong')}
        onPress={() => router.push('/wrong-answers' as never)}
      />
      <MenuRow
        icon="cards"
        gradient="violet"
        title={t('study.srs')}
        subtitle={t('study.srsTapFlip')}
        onPress={() => router.push('/srs' as never)}
      />
    </Screen>
  );
}
