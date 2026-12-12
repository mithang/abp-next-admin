import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Path as SvgPath } from 'react-native-svg';
import {
  Card,
  Chip,
  FadeIn,
  GradientFill,
  ProgressBar,
  QueryState,
  Screen,
  StarsRow,
  textStyles,
} from '../../components/design/ui';
import { colors, radius, shadow, type GradientName } from '../../components/design/theme';
import { Icon, type IconName } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { getGamificationProfile } from '../../features/home/api';
import { getLearningPath } from '../../features/learning/api';
import { currentChapter, localized, parsePath, parseProfile, type PathChapter } from '../../lib/model';
import { haptics } from '../../components/design/haptics';

const STAGE_GRADIENTS: GradientName[] = ['teal', 'primary', 'violet', 'amber'];
const NODE_ICONS: IconName[] = ['book', 'headphones', 'mic', 'message', 'puzzle', 'star'];
const ROW_H = 124;
const NODE = 78;
/** Tọa độ ngang uốn lượn của nút trên bản đồ (tỉ lệ chiều rộng). */
const X_PATTERN = [0.5, 0.74, 0.52, 0.27];

function PulseRing() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }) }],
        },
      ]}
    />
  );
}

function ChapterNode({
  chapter,
  index,
  width,
  isCurrent,
  onPress,
}: {
  chapter: PathChapter;
  index: number;
  width: number;
  isCurrent: boolean;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const cx = width * X_PATTERN[index % X_PATTERN.length];
  const labelLeft = cx > width * 0.55;
  const gradient: GradientName = chapter.completed
    ? 'green'
    : isCurrent
      ? 'primary'
      : chapter.locked
        ? 'night'
        : 'violet';
  const icon: IconName = chapter.locked
    ? 'lock'
    : chapter.completed
      ? 'check'
      : NODE_ICONS[index % NODE_ICONS.length];

  return (
    <View style={{ height: ROW_H }}>
      {isCurrent ? (
        <View style={[styles.startBubble, { left: cx - 44 }]}>
          <Text style={styles.startText}>{t('path.startHere').toUpperCase()}</Text>
          <View style={styles.startTail} />
        </View>
      ) : null}
      <Pressable
        onPress={() => {
          if (chapter.locked) return;
          haptics.tap();
          onPress();
        }}
        disabled={chapter.locked}
        accessibilityRole="button"
        accessibilityState={{ disabled: chapter.locked }}
        accessibilityLabel={`${localized(chapter.raw, i18n.language)}${chapter.locked ? `, ${t('path.locked')}` : chapter.completed ? `, ${t('path.completed')}` : ''}`}
        testID={`chapter-node-${chapter.id}`}
        style={({ pressed }) => [
          styles.nodeWrap,
          { left: cx - NODE / 2, top: isCurrent ? 30 : 16 },
          pressed && !chapter.locked && { transform: [{ scale: 0.94 }] },
        ]}
      >
        {isCurrent ? <PulseRing /> : null}
        <View
          style={[
            styles.node,
            chapter.locked && styles.nodeLocked,
            shadow.glow(chapter.completed ? colors.greenDark : isCurrent ? colors.primaryDark : '#1E293B'),
          ]}
        >
          <GradientFill name={gradient} radius={NODE / 2} />
          <View style={styles.nodeInner}>
            <Icon name={icon} size={32} color={chapter.locked ? colors.faint : '#FFFFFF'} />
          </View>
        </View>
        {chapter.stars > 0 ? (
          <View style={styles.nodeStars}>
            <StarsRow stars={chapter.stars} size={15} />
          </View>
        ) : null}
      </Pressable>

      {/* Nhãn chương bên cạnh nút */}
      <View
        style={[
          styles.nodeLabel,
          labelLeft
            ? { right: width - cx + NODE / 2 + 14, alignItems: 'flex-end' }
            : { left: cx + NODE / 2 + 14, alignItems: 'flex-start' },
          { top: isCurrent ? 40 : 26, maxWidth: width * 0.36 },
        ]}
        pointerEvents="none"
      >
        <Text
          style={[styles.nodeTitle, chapter.locked && { color: colors.faint }, labelLeft && { textAlign: 'right' }]}
          numberOfLines={2}
        >
          {localized(chapter.raw, i18n.language, `${t('path.chapter')} ${index + 1}`)}
        </Text>
        <Text style={[textStyles.small, labelLeft && { textAlign: 'right' }]}>
          {chapter.locked
            ? t('path.locked')
            : chapter.completed
              ? t('path.completed')
              : isCurrent
                ? t('path.continueHere')
                : t('common.start')}
          {chapter.questionCount ? ` · ${chapter.questionCount} ${t('path.questions')}` : ''}
        </Text>
        {chapter.rewardStones && !chapter.completed ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="gem" size={13} color={colors.gem} filled />
            <Text style={{ color: colors.gem, fontSize: 12, fontWeight: '800' }}>
              +{chapter.rewardStones}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Lộ trình bản đồ: học đoạn → unit → chương, nút uốn lượn khóa/đang học/hoàn thành/sao. */
export default function PathScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const mapWidth = Math.min(windowWidth, 560) - 36;
  const query = useQuery({ queryKey: ['ec', 'path'], queryFn: getLearningPath });
  const profileQ = useQuery({ queryKey: ['ec', 'gamification'], queryFn: getGamificationProfile });
  const profile = parseProfile(profileQ.data);
  const stages = parsePath(query.data);
  const current = currentChapter(stages);
  // Offset chỉ số chương toàn cục cho từng unit (vị trí uốn lượn liên tục).
  const unitOffsets = useMemo(() => {
    const offsets = new Map<string, number>();
    let acc = 0;
    stages.forEach((stage, si) => {
      stage.units.forEach((unit, ui) => {
        offsets.set(`${si}-${ui}`, acc);
        acc += unit.chapters.length;
      });
    });
    return offsets;
  }, [stages]);

  return (
    <Screen
      title={t('path.title')}
      subtitle={t('auth.onboarding1')}
      testID="path-screen"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      headerRight={
        <View style={{ flexDirection: 'row', gap: 7 }}>
          <Chip label={`${profile.currentStreak}`} icon="flame" color={colors.flame} />
          <Chip
            label={profile.unlimitedHearts ? '∞' : `${profile.hearts}`}
            icon="heart"
            color={colors.heart}
          />
        </View>
      }
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!stages.length}
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 22 }}>
          {stages.map((stage, si) => {
            const stageChapters = stage.units.flatMap((u) => u.chapters);
            const doneCount = stageChapters.filter((c) => c.completed).length;
            const percent = stage.totalStars
              ? (stage.earnedStars / stage.totalStars) * 100
              : stageChapters.length
                ? (doneCount / stageChapters.length) * 100
                : 0;
            return (
              <View key={stage.id || si} style={{ gap: 14 }}>
                <FadeIn delay={si * 60}>
                  <Card gradient={STAGE_GRADIENTS[si % STAGE_GRADIENTS.length]} style={{ padding: 17 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
                      <Mascot
                        size={62}
                        mood={si === 0 ? 'happy' : si === 1 ? 'think' : si === 2 ? 'cheer' : 'love'}
                        variant={(['teal', 'blue', 'violet', 'amber'] as const)[si % 4]}
                        accessory={si === 3 ? 'crown' : 'star'}
                      />
                      <View style={{ flex: 1, gap: 5 }}>
                        <Text style={styles.stageKicker}>
                          {t('path.stage')} {si + 1}
                        </Text>
                        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 19 }}>
                          {localized(stage.raw, i18n.language, `${t('path.stage')} ${si + 1}`)}
                        </Text>
                        <ProgressBar percent={percent} height={10} gradient="amber" trackColor="rgba(255,255,255,0.28)" />
                        <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '700' }}>
                          {stage.earnedStars}/{stage.totalStars} {t('path.stageStars')} · {doneCount}/{stageChapters.length}{' '}
                          {t('path.chapter').toLowerCase()}
                        </Text>
                      </View>
                    </View>
                  </Card>
                </FadeIn>

                {stage.units.map((unit, ui) => {
                  const startIndex = unitOffsets.get(`${si}-${ui}`) ?? 0;
                  const points = unit.chapters
                    .map((_, ci) => {
                      const gi = startIndex + ci;
                      const x = mapWidth * X_PATTERN[gi % X_PATTERN.length];
                      const y = ci * ROW_H + (current?.chapter.id === unit.chapters[ci].id ? 30 : 16) + NODE / 2;
                      return `${ci === 0 ? 'M' : 'L'} ${x} ${y}`;
                    })
                    .join(' ');
                  return (
                    <View key={unit.id || ui} style={{ gap: 6 }}>
                      <View style={styles.unitPill}>
                        <Icon name="layers" size={16} color={colors.primary} />
                        <Text style={styles.unitText} numberOfLines={1}>
                          {t('path.unit')} {ui + 1} · {localized(unit.raw, i18n.language)}
                        </Text>
                        {unit.chapters.length && unit.chapters.every((c) => c.completed) ? (
                          <Chip label={t('path.unitDone')} icon="check" color={colors.green} filled />
                        ) : null}
                      </View>
                      <View style={{ position: 'relative' }}>
                        {unit.chapters.length > 1 ? (
                          <Svg
                            width={mapWidth}
                            height={unit.chapters.length * ROW_H}
                            style={{ position: 'absolute', left: 0, top: 0 }}
                            pointerEvents="none"
                          >
                            <SvgPath
                              d={points}
                              stroke="rgba(120,150,255,0.45)"
                              strokeWidth={5}
                              strokeDasharray="1 14"
                              strokeLinecap="round"
                              fill="none"
                            />
                          </Svg>
                        ) : null}
                        {unit.chapters.map((chapter, ci) => (
                          <ChapterNode
                            key={chapter.id || ci}
                            chapter={chapter}
                            index={startIndex + ci}
                            width={mapWidth}
                            isCurrent={current?.chapter.id === chapter.id}
                            onPress={() =>
                              router.push({
                                pathname: '/chapter/[id]',
                                params: {
                                  id: chapter.id,
                                  title: localized(chapter.raw, i18n.language),
                                },
                              } as never)
                            }
                          />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stageKicker: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  unitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  unitText: { color: colors.text, fontWeight: '800', fontSize: 13.5, flexShrink: 1 },
  nodeWrap: { position: 'absolute', width: NODE, alignItems: 'center' },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
    borderBottomWidth: 7,
    borderBottomColor: 'rgba(0,0,0,0.35)',
  },
  nodeLocked: { borderColor: colors.border, opacity: 0.75 },
  nodeInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  nodeStars: { marginTop: 3 },
  pulse: {
    position: 'absolute',
    top: 0,
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  startBubble: {
    position: 'absolute',
    top: -4,
    width: 88,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 6,
    zIndex: 2,
    ...shadow.card,
  },
  startText: { color: colors.primaryDark, fontWeight: '900', fontSize: 12.5, letterSpacing: 0.5 },
  startTail: {
    position: 'absolute',
    bottom: -5,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  nodeLabel: { position: 'absolute', gap: 3 },
  nodeTitle: { color: colors.text, fontWeight: '900', fontSize: 14.5, lineHeight: 18 },
});
