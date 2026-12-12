import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  EmptyState,
  FadeIn,
  GhostButton,
  QueryState,
  Screen,
  SectionHeader,
  Skeleton,
  textStyles,
} from '../components/design/ui';
import { colors, radius } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { DAILY_STORY_QUERY_KEY, getDailyStory, getStories, STORIES_QUERY_KEY } from '../features/stories/api';
import { DailyStoryCard, StoryCard } from '../features/stories/StoryCards';
import {
  STORY_STAGES,
  parseStoryDetail,
  parseStoryList,
  type StoryStage,
} from '../features/stories/stories';

const PAGE_SIZE = 20;

/** Thư viện truyện tương tác (B12): truyện hôm nay + lọc học đoạn + danh sách thẻ truyện. */
export default function StoriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [stage, setStage] = useState<StoryStage | null>(null);
  const [pages, setPages] = useState(1);

  const daily = useQuery({
    queryKey: DAILY_STORY_QUERY_KEY,
    queryFn: getDailyStory,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const list = useQuery({
    queryKey: [...STORIES_QUERY_KEY, stage, pages],
    queryFn: () => getStories(stage, 0, PAGE_SIZE * pages),
    // Giữ danh sách cũ khi tải thêm trang, nhưng đổi học đoạn thì hiện skeleton.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[2] === stage ? prev : undefined,
  });

  const dailyStory = daily.data ? parseStoryDetail(daily.data) : null;
  const { totalCount, items } = parseStoryList(list.data);
  const hasMore = items.length < totalCount;

  const openStory = (id: string) =>
    router.push({ pathname: '/story/[id]', params: { id } } as never);

  const selectStage = (next: StoryStage | null) => {
    setStage(next);
    setPages(1);
  };

  return (
    <Screen
      title={t('stories.title')}
      subtitle={t('stories.subtitle')}
      showBack
      testID="stories-screen"
      refreshing={list.isRefetching || daily.isRefetching}
      onRefresh={() => {
        void list.refetch();
        void daily.refetch();
      }}
    >
      {/* Truyện hôm nay */}
      {daily.isLoading ? (
        <Card style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Skeleton height={84} width={84} radius={radius.lg} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton height={16} width="45%" />
              <Skeleton height={20} width="85%" />
              <Skeleton height={13} width="65%" />
            </View>
            <Mascot size={58} mood="think" variant="amber" />
          </View>
          <Skeleton height={48} radius={radius.lg} />
        </Card>
      ) : dailyStory ? (
        <FadeIn>
          <DailyStoryCard story={dailyStory} onPress={() => openStory(dailyStory.id)} />
        </FadeIn>
      ) : (
        <Card accent="rgba(255,176,32,0.5)">
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Mascot size={62} mood="sleep" variant="amber" />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={textStyles.h3}>{t('stories.dailyTitle')}</Text>
              <Text style={textStyles.muted}>{t('stories.dailyEmpty')}</Text>
            </View>
          </View>
          {daily.isError ? (
            <GhostButton
              title={t('common.retry')}
              icon="refresh"
              loading={daily.isRefetching}
              onPress={() => void daily.refetch()}
            />
          ) : null}
        </Card>
      )}

      {/* Lọc theo học đoạn */}
      <SectionHeader title={t('stories.library')} icon="book" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 4 }}
      >
        {([null, ...STORY_STAGES] as (StoryStage | null)[]).map((value) => {
          const active = stage === value;
          const label = value === null ? t('stories.stageAll') : t(`stories.stage${value}`);
          return (
            <Pressable
              key={value ?? 'all'}
              onPress={() => selectStage(value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              testID={`stories-stage-${value ?? 'all'}`}
              style={({ pressed }) => [
                styles.stageChip,
                active && styles.stageChipActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Icon
                name={value === null ? 'layers' : 'book'}
                size={16}
                color={active ? '#FFFFFF' : colors.muted}
              />
              <Text style={[styles.stageChipText, active && { color: '#FFFFFF' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Danh sách truyện */}
      <QueryState
        isLoading={list.isLoading}
        isError={list.isError}
        error={list.error}
        onRetry={() => void list.refetch()}
      >
        {items.length ? (
          <>
            {items.map((story, i) => (
              <FadeIn key={story.id} delay={Math.min(i, 6) * 45}>
                <StoryCard story={story} onPress={() => openStory(story.id)} />
              </FadeIn>
            ))}
            {hasMore ? (
              <GhostButton
                title={t('stories.loadMore')}
                icon="plus"
                loading={list.isFetching}
                onPress={() => setPages((p) => p + 1)}
                testID="stories-load-more"
              />
            ) : null}
          </>
        ) : (
          <EmptyState title={t('stories.library')} message={t('stories.empty')} mood="sleep" />
        )}
      </QueryState>

      {items.length ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <Chip label={`${items.length}/${totalCount} ${t('stories.storyOf')}`} icon="book" color={colors.violet} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
  },
  stageChipActive: {
    backgroundColor: colors.violetDark,
    borderColor: colors.violet,
  },
  stageChipText: { color: colors.muted, fontWeight: '800', fontSize: 14 },
});
