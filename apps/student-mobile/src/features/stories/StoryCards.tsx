import { Pressable, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  GradientButton,
  GradientFill,
  IconBadge,
  textStyles,
} from '../../components/design/ui';
import { colors, radius, type GradientName } from '../../components/design/theme';
import { Icon, type IconName } from '../../components/design/Icon';
import { Mascot } from '../../components/design/Mascot';
import { DAILY_STORY_QUERY_KEY, getDailyStory } from './api';
import {
  coverKind,
  formatStoryScore,
  localizedStorySummary,
  localizedStoryTitle,
  parseStoryDetail,
  type StorySummary,
} from './stories';

const STAGE_GRADIENTS: Record<number, GradientName> = {
  1: 'teal',
  2: 'primary',
  3: 'violet',
  4: 'pink',
};

export function storyGradient(story: Pick<StorySummary, 'stage'>): GradientName {
  return (story.stage && STAGE_GRADIENTS[story.stage]) || 'violet';
}

/** Bìa truyện: icon nội bộ hoặc glyph/emoji backend seed, trên nền gradient theo học đoạn. */
export function StoryCover({
  story,
  size = 76,
}: {
  story: Pick<StorySummary, 'coverIcon' | 'stage'>;
  size?: number;
}) {
  const cover = coverKind(story.coverIcon);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.lg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <GradientFill name={storyGradient(story)} radius={radius.lg} />
      {cover.type === 'icon' ? (
        <Icon name={cover.name as IconName} size={size * 0.52} color="#FFFFFF" />
      ) : (
        <Text style={{ fontSize: size * 0.46 }}>{cover.glyph}</Text>
      )}
    </View>
  );
}

/** Dòng meta + thưởng dùng chung cho thẻ thư viện và thẻ truyện hôm nay. */
export function StoryMeta({ story, light = false }: { story: StorySummary; light?: boolean }) {
  const { t } = useTranslation();
  const metaColor = light ? 'rgba(255,255,255,0.9)' : colors.muted;
  const parts: string[] = [];
  if (story.stage) parts.push(t(`stories.stage${story.stage}`));
  if (story.level) parts.push(`${t('stories.level')} ${story.level}`);
  if (story.estimatedMinutes) parts.push(`${story.estimatedMinutes} ${t('common.minutes')}`);
  if (story.bubbleCount) parts.push(`${story.bubbleCount} ${t('stories.bubbles')}`);
  if (story.questionCount) parts.push(`${story.questionCount} ${t('stories.questions')}`);
  return (
    <View style={{ gap: 6 }}>
      {parts.length ? (
        <Text style={{ color: metaColor, fontSize: 12.5, lineHeight: 17 }}>{parts.join(' · ')}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {story.xpReward ? (
          <Chip label={`+${story.xpReward} ${t('home.xp')}`} icon="bolt" color={colors.amber} filled />
        ) : null}
        {story.spiritStoneReward ? (
          <Chip
            label={`+${story.spiritStoneReward} ${t('home.gems')}`}
            icon="gem"
            color={colors.primaryDark}
            filled
          />
        ) : null}
        {story.myCompleted ? (
          <Chip
            label={
              story.myBestScore !== null
                ? `${t('stories.completed')} · ${formatStoryScore(story.myBestScore)}`
                : t('stories.completed')
            }
            icon="check"
            color={colors.greenDark}
            filled
          />
        ) : null}
        {story.completionCount ? (
          <Text style={{ color: metaColor, fontSize: 12 }}>
            {story.completionCount} {t('stories.completions')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Thẻ một truyện trong thư viện: bìa, tiêu đề, tóm tắt, meta, thưởng, trạng thái. */
export function StoryCard({ story, onPress }: { story: StorySummary; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const title = localizedStoryTitle(story, i18n.language);
  const summary = localizedStorySummary(story, i18n.language);
  return (
    <Card onPress={onPress} testID={`story-card-${story.id}`} accessibilityLabel={title}>
      <View style={{ flexDirection: 'row', gap: 13 }}>
        <StoryCover story={story} />
        <View style={{ flex: 1, gap: 5 }}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {story.isDailyToday ? (
              <Chip label={t('stories.dailyBadge')} icon="sun" color={colors.orange} filled />
            ) : null}
            {story.stage ? (
              <Chip label={t(`stories.stage${story.stage}`)} icon="layers" color={colors.violet} />
            ) : null}
          </View>
          <Text style={textStyles.h3} numberOfLines={2}>
            {title}
          </Text>
          {summary ? (
            <Text style={textStyles.muted} numberOfLines={2}>
              {summary}
            </Text>
          ) : null}
          <StoryMeta story={story} />
        </View>
        <Icon name="chevronRight" size={20} color={colors.faint} />
      </View>
    </Card>
  );
}

/** Thẻ truyện hôm nay nổi bật đầu thư viện, kèm mascot + CTA đọc ngay. */
export function DailyStoryCard({
  story,
  onPress,
}: {
  story: StorySummary;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation();
  const title = localizedStoryTitle(story, i18n.language);
  const summary = localizedStorySummary(story, i18n.language);
  return (
    <Card gradient="violet" style={{ padding: 18 }} testID="story-daily-card">
      <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
        <StoryCover story={story} size={84} />
        <View style={{ flex: 1, gap: 5 }}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip label={t('stories.dailyTitle')} icon="sun" color={colors.orange} filled />
            {story.myCompleted ? (
              <Chip label={t('stories.completed')} icon="check" color={colors.greenDark} filled />
            ) : null}
          </View>
          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 19, lineHeight: 24 }} numberOfLines={2}>
            {title}
          </Text>
          {summary ? (
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5, lineHeight: 19 }} numberOfLines={2}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Mascot size={64} mood="cheer" variant="amber" float />
      </View>
      <StoryMeta story={story} light />
      <GradientButton
        title={story.myCompleted ? t('stories.readAgain') : t('stories.readNow')}
        icon="play"
        gradient="amber"
        onPress={onPress}
        testID="story-daily-read"
      />
    </Card>
  );
}

/**
 * Lối vào truyện từ Home: hiện truyện hôm nay thật khi tải được,
 * lỗi/chưa có truyện hôm nay vẫn bấm vào thư viện được (không chặn Home).
 */
export function DailyStoryHomeCard() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const daily = useQuery({
    queryKey: DAILY_STORY_QUERY_KEY,
    queryFn: getDailyStory,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const story = daily.data ? parseStoryDetail(daily.data) : null;
  const title = story ? localizedStoryTitle(story, i18n.language) : t('stories.dailyTitle');
  const subtitle = story
    ? localizedStorySummary(story, i18n.language) || t('stories.homeSubtitle')
    : t('stories.homeSubtitle');
  return (
    <Pressable
      onPress={() =>
        story
          ? router.push({ pathname: '/story/[id]', params: { id: story.id } } as never)
          : router.push('/stories' as never)
      }
      accessibilityRole="button"
      accessibilityLabel={`${t('stories.title')}: ${title}`}
      testID="home-daily-story"
      style={({ pressed }) => [pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <Card gradient="violet" style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
          {story ? <StoryCover story={story} size={66} /> : <IconBadge icon="book" gradient="amber" size={66} />}
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Chip label={t('stories.dailyBadge')} icon="sun" color={colors.orange} filled />
              {story?.myCompleted ? (
                <Chip label={t('stories.completed')} icon="check" color={colors.greenDark} filled />
              ) : null}
            </View>
            <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17, lineHeight: 22 }} numberOfLines={2}>
              {title}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 18 }} numberOfLines={2}>
              {subtitle}
            </Text>
            {story ? <StoryMeta story={story} light /> : null}
          </View>
          <Mascot size={58} mood="happy" variant="amber" float />
        </View>
      </Card>
    </Pressable>
  );
}
